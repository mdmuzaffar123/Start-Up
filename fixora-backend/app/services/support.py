"""Requests for the Fixora team. They answer from the admin page."""
from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.booking import Booking
from app.models.message import Ticket
from app.models.user import User

MAX_OPEN_TICKETS = 10


def open_ticket(db: Session, user: User, topic: str, message: str, booking_code: str | None = None) -> Ticket:
    waiting = select(func.count()).select_from(Ticket).where(Ticket.user_id == user.id, Ticket.status == "open")
    if db.scalar(waiting) >= MAX_OPEN_TICKETS:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "You have several requests waiting already. We'll answer those first.")
    if booking_code:
        mine = select(Booking.id).where(Booking.code == booking_code, (Booking.user_id == user.id) | (Booking.partner_id == user.id))
        if not db.scalars(mine).first():
            raise HTTPException(status.HTTP_400_BAD_REQUEST, "Booking not found")
    ticket = Ticket(user_id=user.id, topic=topic, message=message, booking_code=booking_code)
    db.add(ticket)
    db.commit()
    return ticket
