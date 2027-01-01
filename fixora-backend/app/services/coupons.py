"""Discount codes: who can use one now, and what it takes off.

The app works out the same discount to show the bill (`src/store/cart.ts`), but the booking is only
made with this one.
"""
from datetime import date, datetime

from fastapi import HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.booking import CANCELLED, Booking
from app.models.catalog import Category
from app.models.coupon import Coupon
from app.models.user import User
from app.services.pricing import percent
from app.services.slots import IST


def _day(d: date) -> str:
    return f"{d.day} {d:%b}"


def uses(db: Session, *where) -> dict[str, int]:
    """How often each code was used. A cancelled booking gives its use back."""
    q = select(Booking.coupon, func.count()).where(Booking.coupon.is_not(None), Booking.status != CANCELLED, *where)
    return dict(db.execute(q.group_by(Booking.coupon)).all())


def state(coupon: Coupon, used: int) -> str:
    today = datetime.now(IST).date()
    if coupon.ends_on and coupon.ends_on < today:
        return "ended"
    if coupon.total_uses is not None and used >= coupon.total_uses:
        return "used_up"
    if coupon.paused:
        return "paused"
    return "planned" if coupon.starts_on and coupon.starts_on > today else "running"


def title(coupon: Coupon, labels: dict[str, str]) -> str:
    off = f"{coupon.percent}%" if coupon.percent else f"₹{coupon.amount:,}"
    if coupon.category_slug:
        where = labels.get(coupon.category_slug, "one category")
        return f"{off} off {where}" + (" on your first booking" if coupon.first_booking else "")
    return f"{off} off" + (" your first booking" if coupon.first_booking else "")


def detail(coupon: Coupon) -> str:
    parts = [
        coupon.percent and coupon.max_off and f"up to ₹{coupon.max_off:,}",
        coupon.min_spend and f"on ₹{coupon.min_spend:,} or more",
        coupon.ends_on and f"until {_day(coupon.ends_on)}",
    ]
    text = " · ".join(p for p in parts if p)
    return text[:1].upper() + text[1:]


def why_not(coupon: Coupon, used: int, mine: int, booked_before: bool) -> str | None:
    """Why this customer can't use it now, whatever is in their cart."""
    now = state(coupon, used)
    if now == "ended":
        return f"{coupon.code} has ended"
    if now == "used_up":
        return f"{coupon.code} has been used up"
    if now == "planned":
        return f"{coupon.code} starts on {_day(coupon.starts_on)}"
    if now == "paused":
        return "That coupon isn't valid"
    if coupon.first_booking and booked_before:
        return f"{coupon.code} is only for your first booking"
    if coupon.per_customer is not None and mine >= coupon.per_customer:
        return f"You've already used {coupon.code}"
    return None


def _known(db: Session, user: User | None) -> tuple[dict[str, int], dict[str, int], bool]:
    if not user:
        return uses(db), {}, False
    before = db.scalars(select(Booking.id).where(Booking.user_id == user.id, Booking.status != CANCELLED).limit(1)).first()
    return uses(db), uses(db, Booking.user_id == user.id), before is not None


def usable(db: Session, user: User | None) -> list[Coupon]:
    """The offers to show this customer. Logged out, we can't know yet what they used before."""
    used, mine, before = _known(db, user)
    shown = set(db.scalars(select(Category.slug).where(Category.hidden.is_(False))))
    rows = db.scalars(select(Coupon).where(Coupon.listed, Coupon.paused.is_(False)).order_by(Coupon.created_at.desc(), Coupon.code))
    return [c for c in rows if (not c.category_slug or c.category_slug in shown) and not why_not(c, used.get(c.code, 0), mine.get(c.code, 0), before)]


def find(db: Session, code: str, user: User | None, lock: bool = False) -> Coupon:
    """The coupon a customer typed, if they can use it. `lock` lets one booking at a time count its uses."""
    q = select(Coupon).where(Coupon.code == code.strip().upper())
    coupon = db.scalars(q.with_for_update() if lock else q).first()
    if not coupon:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "That coupon isn't valid")
    used, mine, before = _known(db, user)
    if reason := why_not(coupon, used.get(coupon.code, 0), mine.get(coupon.code, 0), before):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, reason)
    return coupon


def discount(db: Session, coupon: Coupon, lines: list[tuple[str, int]]) -> int:
    """What it takes off a cart of (category, rupees)."""
    spend = sum(rupees for slug, rupees in lines if coupon.category_slug in (None, slug))
    if not spend:
        label = db.scalar(select(Category.label).where(Category.slug == coupon.category_slug))
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"{coupon.code} is only for {label}")
    if spend < coupon.min_spend:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"{coupon.code} needs services for ₹{coupon.min_spend:,} or more")
    if coupon.percent:
        return min(percent(spend, coupon.percent), coupon.max_off or spend)
    return min(coupon.amount, spend)
