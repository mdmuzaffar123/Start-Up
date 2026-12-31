"""A customer's own bookings. Every endpoint needs a login token."""
import secrets

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.api.routes.addresses import own_address
from app.models.booking import CANCELLED, CHANGEABLE, Booking, BookingItem
from app.models.catalog import Service
from app.models.user import User
from app.schemas.booking import BookingIn, BookingItemIn, BookingOut, RatingIn, SlotIn
from app.services import payments, wallet
from app.services.jobs import change, stamp, unassigned
from app.services.notify import notify
from app.services.pricing import FIRST_BOOKING_COUPON, compute_bill, partner_payout
from app.services.slots import is_bookable

router = APIRouter(prefix="/bookings", tags=["bookings"])

NO_CHANGES = "This booking can't be changed any more"
CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"  # no 0/O, 1/I/L: codes get read out on calls


def _bad(message: str) -> HTTPException:
    return HTTPException(status.HTTP_400_BAD_REQUEST, message)


def _conflict(message: str) -> HTTPException:
    return HTTPException(status.HTTP_409_CONFLICT, message)


def _own_booking(code: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> Booking:
    """The booking, only if it belongs to the caller. Someone else's looks like it doesn't exist."""
    booking = db.scalars(select(Booking).where(Booking.code == code, Booking.user_id == user.id)).first()
    if not booking:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Booking not found")
    return booking


def _check_slot(slot: SlotIn) -> None:
    if not is_bookable(slot.date, slot.time):
        raise _bad("That time is no longer available. Please pick another slot.")


def _priced_item(line: BookingItemIn, db: Session) -> BookingItem:
    service = db.get(Service, line.service_id)
    if not service:
        raise _bad("A service in your cart is no longer available")
    price = service.price
    if line.package is not None:
        package = next((p for p in service.packages if p["name"] == line.package), None)
        if not package:
            raise _bad(f"That package is no longer available for {service.name}")
        price = package["price"]
    return BookingItem(service_id=service.id, name=service.name, package=line.package, price=price, qty=line.qty)


def _by_client_ref(db: Session, user: User, ref: str) -> Booking | None:
    return db.scalars(select(Booking).where(Booking.user_id == user.id, Booking.client_ref == ref)).first()


def _tell_worker(db: Session, booking: Booking, title: str, body: str) -> None:
    if booking.partner_id:  # as it was before this change
        notify(db, booking.partner_id, title, body, "/partner")


def _new_code(db: Session) -> str:
    while True:
        code = "FIX-" + "".join(secrets.choice(CODE_ALPHABET) for _ in range(6))
        if not db.scalars(select(Booking.id).where(Booking.code == code)).first():
            return code


@router.post("", response_model=BookingOut, status_code=status.HTTP_201_CREATED)
def create_booking(body: BookingIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if already := _by_client_ref(db, user, body.client_ref):
        return already

    _check_slot(body)
    address = own_address(db, user, body.address_id)
    items = [_priced_item(line, db) for line in body.items]

    if body.coupon is not None:
        if body.coupon != FIRST_BOOKING_COUPON:
            raise _bad("That coupon isn't valid")
        booked_before = select(Booking.id).where(Booking.user_id == user.id, Booking.status != CANCELLED)
        if db.scalars(booked_before).first():
            raise _bad(f"{FIRST_BOOKING_COUPON} is only for your first booking")

    bill = compute_bill(sum(i.price * i.qty for i in items), body.coupon, user.is_plus)
    if bill.total != body.expected_total:
        raise _conflict(f"The price has changed to ₹{bill.total:,}. Please check your cart and confirm again.")

    booking = Booking(
        code=_new_code(db),
        user_id=user.id,
        client_ref=body.client_ref,
        date=body.date,
        time=body.time,
        contact_name=body.contact_name,
        phone=user.phone,
        address=f"{address.line}, {address.area} {address.pincode}",
        area=f"{address.area} {address.pincode}",
        lat=address.lat,
        lng=address.lng,
        payment_method=body.payment_method,
        coupon=body.coupon,
        item_total=bill.item_total,
        visit_fee=bill.visit_fee,
        discount=bill.discount,
        tax=bill.tax,
        method_discount=0,
        total=bill.total,
        payout=partner_payout(bill.item_total),
        history=stamp(None, "confirmed"),
        start_otp=f"{secrets.randbelow(10_000):04d}",
        items=items,
    )
    db.add(booking)
    try:
        db.flush()
        if body.payment_method == "wallet":
            wallet.debit(db, user.id, bill.total, f"Booking {booking.code}")
            payment = payments.new_payment(user, "booking", bill.total, booking.id)
            payment.provider, payment.status, booking.payment_status = "wallet", "paid", "paid"
            db.add(payment)
        notify(
            db, user.id, "Booking confirmed", f"{booking.code} on {body.date:%d %b} at {body.time}.",
            f"/track?code={booking.code}",
        )
        db.commit()
    except IntegrityError:
        # The same request arrived twice at once and the other one won.
        db.rollback()
        if already := _by_client_ref(db, user, body.client_ref):
            return already
        raise
    return booking


@router.get("", response_model=list[BookingOut])
def list_bookings(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """The caller's latest 100 bookings, newest visit first."""
    q = select(Booking).where(Booking.user_id == user.id)
    return db.scalars(q.order_by(Booking.date.desc(), Booking.time.desc(), Booking.id.desc()).limit(100)).all()


@router.get("/{code}", response_model=BookingOut)
def get_booking(booking: Booking = Depends(_own_booking)):
    return booking


@router.post("/{code}/cancel", response_model=BookingOut)
def cancel_booking(booking: Booking = Depends(_own_booking), db: Session = Depends(get_db)):
    """Anything already paid goes back to the customer."""
    refund = None

    def also():
        nonlocal refund
        refund = payments.refund_booking(db, booking.id)
        _tell_worker(db, booking, "Job cancelled", f"The customer cancelled {booking.code}.")

    change(
        db, booking, CHANGEABLE, NO_CHANGES, also=also, status=CANCELLED, history=stamp(booking.history, CANCELLED)
    )
    payments.send_refund(db, refund)
    return booking


@router.post("/{code}/reschedule", response_model=BookingOut)
def reschedule_booking(body: SlotIn, booking: Booking = Depends(_own_booking), db: Session = Depends(get_db)):
    """A worker agreed to the old time, not the new one, so the job goes back to the open list."""
    _check_slot(body)
    return change(
        db, booking, CHANGEABLE, NO_CHANGES,
        also=lambda: _tell_worker(db, booking, "Job moved", f"The customer moved {booking.code}, so it's back on the open list."),
        date=body.date, time=body.time, **unassigned(booking.history),
    )


@router.post("/{code}/rate", response_model=BookingOut)
def rate_booking(body: RatingIn, booking: Booking = Depends(_own_booking), db: Session = Depends(get_db)):
    if booking.status != "completed":
        raise _conflict("You can rate this once the job is complete")
    booking.rating, booking.review_tags, booking.review = body.rating, body.tags, body.review
    db.commit()
    return booking
