"""A customer's own bookings. Every endpoint needs a login token."""
import secrets

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.api.routes.addresses import own_address
from app.models.booking import Booking, BookingItem
from app.models.catalog import Service
from app.models.user import User
from app.schemas.booking import BookingIn, BookingItemIn, BookingOut, RatingIn, SlotIn
from app.services import bookings, coupons, payments, wallet
from app.services.jobs import stamp
from app.services.notify import notify
from app.services.offer import on_offer
from app.services.pricing import compute_bill, partner_payout, rules

router = APIRouter(prefix="/bookings", tags=["bookings"])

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


def _priced_item(line: BookingItemIn, db: Session) -> tuple[BookingItem, str]:
    """What to save, and the service's category."""
    service = db.scalars(select(Service).where(Service.id == line.service_id, on_offer())).first()
    if not service:
        raise _bad("A service in your cart is no longer available")
    price = service.price
    if line.package is not None:
        package = next((p for p in service.packages if p["name"] == line.package), None)
        if not package:
            raise _bad(f"That package is no longer available for {service.name}")
        price = package["price"]
    return BookingItem(service_id=service.id, name=service.name, package=line.package, price=price, qty=line.qty), service.category_slug


def _by_client_ref(db: Session, user: User, ref: str) -> Booking | None:
    return db.scalars(select(Booking).where(Booking.user_id == user.id, Booking.client_ref == ref)).first()


def _new_code(db: Session) -> str:
    while True:
        code = "FIX-" + "".join(secrets.choice(CODE_ALPHABET) for _ in range(6))
        if not db.scalars(select(Booking.id).where(Booking.code == code)).first():
            return code


@router.post("", response_model=BookingOut, status_code=status.HTTP_201_CREATED)
def create_booking(body: BookingIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if already := _by_client_ref(db, user, body.client_ref):
        return already

    if not user.phone:
        raise _bad("Add your mobile number first, so the professional can reach you")
    bookings.check_slot(body.date, body.time)
    address = own_address(db, user, body.address_id)
    priced = [_priced_item(line, db) for line in body.items]
    items = [item for item, _ in priced]

    coupon, coupon_off = None, 0
    if body.coupon is not None:
        try:
            coupon = coupons.find(db, body.coupon, user, lock=True)
        except HTTPException:
            # The same request arrived twice at once, and the other one has just used it.
            if already := _by_client_ref(db, user, body.client_ref):
                return already
            raise
        coupon_off = coupons.discount(db, coupon, [(slug, i.price * i.qty) for i, slug in priced])

    now = rules(db)
    bill = compute_bill(now, sum(i.price * i.qty for i in items), coupon_off, user.is_plus)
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
        coupon=coupon and coupon.code,
        coupon_discount=bill.coupon_discount,
        item_total=bill.item_total,
        visit_fee=bill.visit_fee,
        discount=bill.discount,
        gst_percent=now.gst_percent,
        tax=bill.tax,
        method_discount=0,
        total=bill.total,
        payout=partner_payout(now, bill.item_total),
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
    return bookings.cancel(db, booking)


@router.post("/{code}/reschedule", response_model=BookingOut)
def reschedule_booking(body: SlotIn, booking: Booking = Depends(_own_booking), db: Session = Depends(get_db)):
    return bookings.reschedule(db, booking, body.date, body.time)


@router.post("/{code}/rate", response_model=BookingOut)
def rate_booking(body: RatingIn, booking: Booking = Depends(_own_booking), db: Session = Depends(get_db)):
    if booking.status != "completed":
        raise _conflict("You can rate this once the job is complete")
    booking.rating, booking.review_tags, booking.review = body.rating, body.tags, body.review
    db.commit()
    return booking
