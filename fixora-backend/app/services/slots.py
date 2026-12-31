"""Which visit times can be booked. Mirrors `src/lib/slots.ts` in the app."""
from datetime import date, datetime, timedelta, timezone

# Visits happen in India, so slots are always Indian time (no daylight saving).
IST = timezone(timedelta(hours=5, minutes=30))

SLOT_TIMES = ["08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "15:00", "16:00", "17:00"]
DAYS_AHEAD = 5  # today + the next 4 days
LEAD_MINUTES = 60  # a visit can't start sooner than this


def starts_at(day: date, time: str) -> datetime:
    hour, minute = map(int, time.split(":"))
    return datetime(day.year, day.month, day.day, hour, minute, tzinfo=IST)


def is_bookable(day: date, time: str, now: datetime | None = None) -> bool:
    now = (now or datetime.now(IST)).astimezone(IST)
    if time not in SLOT_TIMES or not 0 <= (day - now.date()).days < DAYS_AHEAD:
        return False
    return starts_at(day, time) - now >= timedelta(minutes=LEAD_MINUTES)


def open_slots(now: datetime | None = None) -> dict[date, list[str]]:
    """Every time that can still be booked, by day. Days that are over are left out."""
    now = (now or datetime.now(IST)).astimezone(IST)
    days = [now.date() + timedelta(days=i) for i in range(DAYS_AHEAD)]
    return {d: times for d in days if (times := [t for t in SLOT_TIMES if is_bookable(d, t, now)])}
