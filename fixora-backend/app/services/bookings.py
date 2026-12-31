"""What a customer can do to a booking, from its own screens or through the assistant."""
from datetime import date

from fastapi import HTTPException, status
from sqlalchemy.orm import Session

from app.models.booking import CANCELLED, CHANGEABLE, Booking
from app.services import payments
from app.services.jobs import change, stamp, unassigned
from app.services.notify import notify
from app.services.slots import is_bookable

NO_CHANGES = "This booking can't be changed any more"


def check_slot(day: date, time: str) -> None:
    if not is_bookable(day, time):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "That time is no longer available. Please pick another slot.")


def _tell_worker(db: Session, booking: Booking, title: str, body: str) -> None:
    if booking.partner_id:  # as it was before this change
        notify(db, booking.partner_id, title, body, "/partner")


def cancel(db: Session, booking: Booking) -> Booking:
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


def reschedule(db: Session, booking: Booking, day: date, time: str) -> Booking:
    """A worker agreed to the old time, not the new one, so the job goes back to the open list."""
    check_slot(day, time)
    return change(
        db, booking, CHANGEABLE, NO_CHANGES,
        also=lambda: _tell_worker(db, booking, "Job moved", f"The customer moved {booking.code}, so it's back on the open list."),
        date=day, time=time, **unassigned(booking.history),
    )
