"""What customers think of each service, from the stars they gave finished bookings."""
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.booking import Booking, BookingItem


def ratings(db: Session) -> dict[str, dict]:
    """{service id: its average and how many people rated it}. Not in it: nobody has yet.

    A booking with several services counts for each of them, once.
    """
    once = (
        select(BookingItem.service_id, Booking.id, Booking.rating)
        .join(Booking, Booking.id == BookingItem.booking_id).where(Booking.rating.is_not(None)).distinct().subquery()
    )
    found = db.execute(select(once.c.service_id, func.avg(once.c.rating), func.count()).group_by(once.c.service_id))
    return {id: {"rating": round(float(average), 1), "reviews": count} for id, average, count in found}
