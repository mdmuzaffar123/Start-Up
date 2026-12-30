"""A customer's own bookings. Every endpoint needs a login token."""
import secrets
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.core.config import settings
from app.models.booking import CANCELLED, CHANGEABLE, STATUS_FLOW, Booking, BookingItem
from app.models.catalog import Service
from app.models.user import User
from app.schemas.booking import BookingIn, BookingItemIn, BookingOut, RatingIn, SlotIn
from app.services.pricing import FIRST_BOOKING_COUPON, compute_bill
from app.services.slots import is_bookable

router = APIRouter(prefix="/bookings", tags=["bookings"])

CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"  # no 0/O, 1/I/L: codes get read out on calls


def _bad(message: str) -> HTTPException:
    return HTTPException(status.HTTP_400_BAD_REQUEST, message)


def _conflict(message: str) -> HTTPException:
    return HTTPException(status.HTTP_409_CONFLICT, message)


def _set_status(booking: Booking, new: str) -> None:
    booking.status = new
    # Reassign: SQLAlchemy doesn't notice changes made inside a JSON value.
    booking.history = {**(booking.history or {}), new: datetime.now(timezone.utc).isoformat(timespec="seconds")}


def _own_booking(code: str, user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> Booking:
    """The booking, only if it belongs to the caller. Someone else's looks like it doesn't exist."""
    booking = db.scalars(select(Booking).where(Booking.code == code, Booking.user_id == user.id)).first()
    if not booking:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Booking not found")
    return booking


def _changeable_booking(booking: Booking = Depends(_own_booking)) -> Booking:
    if booking.status not in CHANGEABLE:
        raise _conflict("This booking can't be changed any more")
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
    items = [_priced_item(line, db) for line in body.items]

    if body.coupon is not None:
        if body.coupon != FIRST_BOOKING_COUPON:
            raise _bad("That coupon isn't valid")
        booked_before = select(Booking.id).where(Booking.user_id == user.id, Booking.status != CANCELLED)
        if db.scalars(booked_before).first():
            raise _bad(f"{FIRST_BOOKING_COUPON} is only for your first booking")

    bill = compute_bill(sum(i.price * i.qty for i in items), body.coupon, body.payment_method)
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
        address=body.address,
        payment_method=body.payment_method,
        coupon=body.coupon,
        item_total=bill.item_total,
        visit_fee=bill.visit_fee,
        discount=bill.discount,
        tax=bill.tax,
        method_discount=bill.method_discount,
        total=bill.total,
        start_otp=f"{secrets.randbelow(10_000):04d}",
        items=items,
    )
    _set_status(booking, "confirmed")
    db.add(booking)
    try:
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
def cancel_booking(booking: Booking = Depends(_changeable_booking), db: Session = Depends(get_db)):
    _set_status(booking, CANCELLED)
    db.commit()
    return booking


@router.post("/{code}/reschedule", response_model=BookingOut)
def reschedule_booking(body: SlotIn, booking: Booking = Depends(_changeable_booking), db: Session = Depends(get_db)):
    _check_slot(body)
    booking.date, booking.time = body.date, body.time
    db.commit()
    return booking


@router.post("/{code}/rate", response_model=BookingOut)
def rate_booking(body: RatingIn, booking: Booking = Depends(_own_booking), db: Session = Depends(get_db)):
    if booking.status != "completed":
        raise _conflict("You can rate this once the job is complete")
    booking.rating, booking.review_tags, booking.review = body.rating, body.tags, body.review
    db.commit()
    return booking


if settings.ENV == "dev":

    @router.post("/{code}/dev-advance", response_model=BookingOut)
    def dev_advance(booking: Booking = Depends(_own_booking), db: Session = Depends(get_db)):
        """DEV ONLY: move the job to its next status, standing in for the partner app."""
        if booking.status not in STATUS_FLOW[:-1]:
            raise _conflict("This booking is already finished")
        _set_status(booking, STATUS_FLOW[STATUS_FLOW.index(booking.status) + 1])
        booking.pro_name = booking.pro_name or "Rohit Kumar"
        db.commit()
        return booking
