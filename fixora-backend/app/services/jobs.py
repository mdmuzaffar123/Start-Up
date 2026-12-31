"""Moving a booking from one status to the next, safely.

Customers and workers change the same booking at the same time, so every change
is a single UPDATE that only applies if the booking is still in the state we
think it is. Reading, checking, then writing would let two workers take one job.
"""
from collections.abc import Callable
from datetime import date, datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models.booking import Booking


ACTIVE = {"assigned", "on_the_way", "in_progress"}


def busy_at(db: Session, day: date, time: str) -> set[int]:
    """Workers who already have a job then."""
    return set(db.scalars(select(Booking.partner_id).where(Booking.date == day, Booking.time == time, Booking.status.in_(ACTIVE), Booking.partner_id.is_not(None))))


def stamp(history: dict | None, new: str) -> dict:
    return {**(history or {}), new: datetime.now(timezone.utc).isoformat(timespec="seconds")}


def change(
    db: Session, booking: Booking, allowed: set[str], error: str, *conditions,
    also: Callable[[], None] | None = None, **values,
) -> Booking:
    """Apply `values` if the booking is still in an `allowed` status, else 409 with `error`.

    `also` runs in the same transaction: either everything is saved or nothing is.
    """
    done = db.execute(
        update(Booking)
        .where(Booking.id == booking.id, Booking.status.in_(allowed), *conditions)
        .values(**values)
        .execution_options(synchronize_session=False)
    )
    if done.rowcount != 1:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, error)
    if also:
        also()
    db.commit()
    db.refresh(booking)
    return booking


def unassigned(history: dict | None) -> dict:
    """Values that put a booking back in the open list."""
    kept = {k: v for k, v in (history or {}).items() if k != "assigned"}
    return {"status": "confirmed", "partner_id": None, "history": kept}
