"""Changing a booking: by the customer (from its screens or through the assistant), or by an admin for them.

`also` lets an admin's change be recorded in the same transaction.
"""
from collections.abc import Callable
from datetime import date

from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models.booking import CANCELLED, CHANGEABLE, Booking
from app.models.partner import Partner
from app.services import payments
from app.services.jobs import ACTIVE, busy_at, change, stamp, unassigned
from app.services.notify import notify
from app.services.slots import is_bookable

NO_CHANGES = "This booking can't be changed any more"


def check_slot(day: date, time: str) -> None:
    if not is_bookable(day, time):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "That time is no longer available. Please pick another slot.")


def _tell_worker(db: Session, booking: Booking, title: str, body: str) -> None:
    if booking.partner_id:  # as it was before this change
        notify(db, booking.partner_id, title, body, "/partner")


def _tell_customer(db: Session, booking: Booking, title: str, body: str) -> None:
    notify(db, booking.user_id, title, body, f"/track?code={booking.code}")


def cancel(db: Session, booking: Booking, by_admin: Callable[[], None] | None = None) -> Booking:
    """Anything already paid goes back to the customer."""
    refund = None

    def also():
        nonlocal refund
        refund = payments.refund_booking(db, booking.id)
        _tell_worker(db, booking, "Job cancelled", f"{'Fixora' if by_admin else 'The customer'} cancelled {booking.code}.")
        if by_admin:
            _tell_customer(db, booking, "Booking cancelled", f"Fixora cancelled {booking.code}. Contact support if you didn't expect this.")
            by_admin()

    change(
        db, booking, CHANGEABLE, NO_CHANGES, also=also, status=CANCELLED, history=stamp(booking.history, CANCELLED)
    )
    payments.send_refund(db, refund)
    return booking


def reschedule(db: Session, booking: Booking, day: date, time: str, by_admin: Callable[[], None] | None = None) -> Booking:
    """A worker agreed to the old time, not the new one, so the job goes back to the open list."""
    check_slot(day, time)

    def also():
        _tell_worker(db, booking, "Job moved", f"{'Fixora' if by_admin else 'The customer'} moved {booking.code}, so it's back on the open list.")
        if by_admin:
            _tell_customer(db, booking, "Booking moved", f"{booking.code} is now on {day:%d %b} at {time}.")
            by_admin()

    return change(
        db, booking, CHANGEABLE, NO_CHANGES,
        also=also,
        date=day, time=time, **unassigned(booking.history),
    )


def assign(db: Session, booking: Booking, partner: Partner, by_admin: Callable[[], None]) -> Booking:
    """An admin gives the job to a worker, instead of waiting for someone to accept it."""
    if partner.status != "approved":
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "This worker isn't approved")
    if booking.partner_id == partner.user_id:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "They already have this job")
    if partner.user_id in busy_at(db, booking.date, booking.time):
        raise HTTPException(status.HTTP_409_CONFLICT, "They already have a job at that time")
    when = f"{booking.code} on {booking.date:%d %b} at {booking.time}"

    def also():
        _tell_worker(db, booking, "Job given to someone else", f"Fixora moved {when} to another professional.")
        notify(db, partner.user_id, "New job for you", f"Fixora gave you {when}.", "/partner")
        _tell_customer(db, booking, f"{partner.name} is coming", f"They'll do {when}.")
        by_admin()

    return change(
        db, booking, CHANGEABLE, NO_CHANGES, Booking.partner_id == booking.partner_id, Booking.date == booking.date, Booking.time == booking.time,
        also=also, status="assigned", partner_id=partner.user_id, history=stamp(booking.history, "assigned"),
    )


def free_worker(db: Session, partner_id: int) -> None:
    """Before blocking a worker: their coming jobs go back to the open list. The caller commits."""
    jobs = db.scalars(select(Booking).where(Booking.partner_id == partner_id, Booking.status.in_(ACTIVE)).with_for_update(of=Booking)).all()
    if any(j.status != "assigned" for j in jobs):
        raise HTTPException(status.HTTP_409_CONFLICT, "They are on a job right now. Try again when it's finished.")
    for job in jobs:
        for field, value in unassigned(job.history).items():
            setattr(job, field, value)
        _tell_customer(db, job, "Finding another professional", f"Yours can no longer make {job.code}. We're looking for someone else.")
