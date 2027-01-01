"""Bookings and the services in them."""
from datetime import date as date_, datetime, timedelta, timezone

from sqlalchemy import JSON, Date, DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint, text
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.partner import Partner
from app.services.geo import distance_km, eta_minutes

# A booking moves through these in order; it can be cancelled before "on_the_way".
STATUS_FLOW = ["confirmed", "assigned", "on_the_way", "in_progress", "completed"]
CANCELLED = "cancelled"
LOCATION_FRESH = timedelta(minutes=3)  # older positions would mislead the customer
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
    completed_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True, index=True)  # for adding up income
    date: Mapped[date_] = mapped_column(Date)  # Indian date and time of the visit
    time: Mapped[str] = mapped_column(String(5))  # "HH:MM"

    contact_name: Mapped[str] = mapped_column(String(80))
    phone: Mapped[str] = mapped_column(String(20))
    address: Mapped[str] = mapped_column(String(300))

    payment_method: Mapped[str] = mapped_column(String(10))  # later | online | wallet (older bookings: upi | card)
    # due -> paid -> refunded, set only by services/payments.py, or
    # due -> collected, when the worker says the customer paid them.
    payment_status: Mapped[str] = mapped_column(String(10), default="due")
    coupon: Mapped[str | None] = mapped_column(String(20), nullable=True, index=True)
    coupon_discount: Mapped[int] = mapped_column(Integer, default=0, server_default=text("0"))  # part of `discount`
    item_total: Mapped[int] = mapped_column(Integer)
    visit_fee: Mapped[int] = mapped_column(Integer)
    discount: Mapped[int] = mapped_column(Integer)
    gst_percent: Mapped[int] = mapped_column(Integer, default=18, server_default=text("18"))  # as it was when they booked
    tax: Mapped[int] = mapped_column(Integer)
    method_discount: Mapped[int] = mapped_column(Integer)
    total: Mapped[int] = mapped_column(Integer)

    tip: Mapped[int] = mapped_column(Integer, default=0, server_default=text("0"))
    lat: Mapped[float | None] = mapped_column(Float, nullable=True)  # copied from the address
    lng: Mapped[float | None] = mapped_column(Float, nullable=True)

    partner_id: Mapped[int | None] = mapped_column(ForeignKey("partners.user_id"), nullable=True, index=True)
    partner: Mapped[Partner | None] = relationship(lazy="joined")
    payout: Mapped[int] = mapped_column(Integer, server_default=text("0"))  # what the worker earns
    area: Mapped[str] = mapped_column(String(110), server_default=text("''"))  # address without the door
    code_tries: Mapped[int] = mapped_column(Integer, default=0, server_default=text("0"))
    code_locked_until: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    start_otp: Mapped[str] = mapped_column(String(4))

    rating: Mapped[int | None] = mapped_column(Integer, nullable=True)
    review_tags: Mapped[list] = mapped_column(JSON, default=list)
    review: Mapped[str] = mapped_column(Text, default="")

    customer_rating: Mapped[int | None] = mapped_column(Integer, nullable=True)  # the worker's, of the customer

    created_at: Mapped[datetime] = mapped_column(DateTime, default=lambda: datetime.now(timezone.utc))
    items: Mapped[list["BookingItem"]] = relationship(
        lazy="selectin", cascade="all, delete-orphan", order_by="BookingItem.id"
    )

    @property
    def pro_name(self) -> str | None:
        return self.partner.name if self.partner else None

    @property
    def pro_phone(self) -> str | None:
        """Shared with the customer only while the job is on."""
        on = self.status in ("assigned", "on_the_way", "in_progress")
        return self.partner.phone if self.partner and on else None

    @property
    def partner_name(self) -> str | None:
        return self.pro_name

    @property
    def pro_location(self) -> dict | None:
        """Where the worker is, shared only while they are on the way."""
        p = self.partner
        if self.status != "on_the_way" or not p or p.lat is None or p.located_at is None:
            return None
        if datetime.now(timezone.utc).replace(tzinfo=None) - p.located_at > LOCATION_FRESH:
            return None
        km = None if self.lat is None else distance_km(p.lat, p.lng, self.lat, self.lng)
        return {
            "lat": p.lat, "lng": p.lng,
            "distance_km": None if km is None else round(km, 1),
            "eta_minutes": None if km is None else eta_minutes(km),
        }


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
