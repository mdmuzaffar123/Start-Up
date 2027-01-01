"""Discount codes. The admin website calls them offers."""
from datetime import date as date_, datetime, timezone

from sqlalchemy import Boolean, Date, DateTime, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Coupon(Base):
    __tablename__ = "coupons"

    code: Mapped[str] = mapped_column(String(20), primary_key=True)  # capitals and digits; bookings point at it, so it never changes
    percent: Mapped[int | None] = mapped_column(Integer, nullable=True)  # either this, with an optional most,
    max_off: Mapped[int | None] = mapped_column(Integer, nullable=True)
    amount: Mapped[int | None] = mapped_column(Integer, nullable=True)  # or this many rupees
    category_slug: Mapped[str | None] = mapped_column(String(40), nullable=True)  # only for services in it
    min_spend: Mapped[int] = mapped_column(Integer, default=0)  # on those services
    first_booking: Mapped[bool] = mapped_column(Boolean, default=False)
    per_customer: Mapped[int | None] = mapped_column(Integer, nullable=True)  # how often each person can use it
    total_uses: Mapped[int | None] = mapped_column(Integer, nullable=True)  # by everyone together
    starts_on: Mapped[date_ | None] = mapped_column(Date, nullable=True)  # Indian dates; both days count
    ends_on: Mapped[date_ | None] = mapped_column(Date, nullable=True)
    listed: Mapped[bool] = mapped_column(Boolean, default=True)  # shown in the cart; otherwise only for who knows the code
    paused: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=lambda: datetime.now(timezone.utc))
