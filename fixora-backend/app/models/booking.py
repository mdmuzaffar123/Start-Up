"""Bookings and the services in them."""
from datetime import date as date_, datetime, timezone

from sqlalchemy import JSON, Date, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base

# A booking moves through these in order; it can be cancelled before "on_the_way".
STATUS_FLOW = ["confirmed", "assigned", "on_the_way", "in_progress", "completed"]
CANCELLED = "cancelled"
CHANGEABLE = {"confirmed", "assigned"}  # customer may still cancel or reschedule


class Booking(Base):
    __tablename__ = "bookings"
    # The app sends the same client_ref when it retries, so a retry can't double-book.
    __table_args__ = (UniqueConstraint("user_id", "client_ref"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    code: Mapped[str] = mapped_column(String(12), unique=True, index=True)  # e.g. FIX-7K2M9Q
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    client_ref: Mapped[str] = mapped_column(String(64))

    status: Mapped[str] = mapped_column(String(20), default="confirmed", index=True)
    history: Mapped[dict] = mapped_column(JSON, default=dict)  # {status: ISO time it was reached}
    date: Mapped[date_] = mapped_column(Date)  # Indian date and time of the visit
    time: Mapped[str] = mapped_column(String(5))  # "HH:MM"

    contact_name: Mapped[str] = mapped_column(String(80))
    phone: Mapped[str] = mapped_column(String(20))
    address: Mapped[str] = mapped_column(String(300))

    payment_method: Mapped[str] = mapped_column(String(10))  # later | upi | card | wallet
    # Stays "due" until a payment gateway confirms the money. Never set it from the app.
    payment_status: Mapped[str] = mapped_column(String(10), default="due")
    coupon: Mapped[str | None] = mapped_column(String(20), nullable=True)
    item_total: Mapped[int] = mapped_column(Integer)
    visit_fee: Mapped[int] = mapped_column(Integer)
    discount: Mapped[int] = mapped_column(Integer)
    tax: Mapped[int] = mapped_column(Integer)
    method_discount: Mapped[int] = mapped_column(Integer)
    total: Mapped[int] = mapped_column(Integer)

    pro_name: Mapped[str | None] = mapped_column(String(80), nullable=True)
    start_otp: Mapped[str] = mapped_column(String(4))

    rating: Mapped[int | None] = mapped_column(Integer, nullable=True)
    review_tags: Mapped[list] = mapped_column(JSON, default=list)
    review: Mapped[str] = mapped_column(Text, default="")

    created_at: Mapped[datetime] = mapped_column(DateTime, default=lambda: datetime.now(timezone.utc))
    items: Mapped[list["BookingItem"]] = relationship(
        lazy="selectin", cascade="all, delete-orphan", order_by="BookingItem.id"
    )


class BookingItem(Base):
    """Name and price are copied here so later catalog changes don't alter old bookings."""

    __tablename__ = "booking_items"

    id: Mapped[int] = mapped_column(primary_key=True)
    booking_id: Mapped[int] = mapped_column(ForeignKey("bookings.id"), index=True)
    service_id: Mapped[str] = mapped_column(String(60))
    name: Mapped[str] = mapped_column(String(120))
    package: Mapped[str | None] = mapped_column(String(120), nullable=True)
    price: Mapped[int] = mapped_column(Integer)  # per unit
    qty: Mapped[int] = mapped_column(Integer)
