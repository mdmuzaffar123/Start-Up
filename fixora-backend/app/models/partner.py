"""Workers (professionals) who carry out bookings, their helpers, and money between them and Fixora."""
from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Integer, String, UniqueConstraint, text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Partner(Base):
    __tablename__ = "partners"

    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), primary_key=True)
    name: Mapped[str] = mapped_column(String(80))
    phone: Mapped[str] = mapped_column(String(20))
    trades: Mapped[list] = mapped_column(JSON)  # category slugs they do
    experience_years: Mapped[int] = mapped_column(Integer, default=0)
    pincode: Mapped[str] = mapped_column(String(6))
    # Never store the full Aadhaar number: the law restricts who may keep it.
    aadhaar_last4: Mapped[str] = mapped_column(String(4))
    status: Mapped[str] = mapped_column(String(12), default="pending")  # pending | approved | rejected
    online: Mapped[bool] = mapped_column(Boolean, default=True)
    # Last position their phone sent. Cleared when they go offline.
    lat: Mapped[float | None] = mapped_column(Float, nullable=True)
    lng: Mapped[float | None] = mapped_column(Float, nullable=True)
    located_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    travel_km: Mapped[int] = mapped_column(Integer, default=25, server_default=text("25"))  # how far they'll go for a job
    training_done: Mapped[list] = mapped_column(JSON, default=list, server_default=text("'[]'"))  # lessons they finished
    # When they agreed to the policies and the background check.
    consented_at: Mapped[datetime] = mapped_column(DateTime, default=lambda: datetime.now(timezone.utc))


class PartnerBank(Base):
    """Where to send a worker's money. The app only ever gets the last digits back."""

    __tablename__ = "partner_banks"

    partner_id: Mapped[int] = mapped_column(ForeignKey("partners.user_id"), primary_key=True)
    account_name: Mapped[str] = mapped_column(String(80), default="")
    account_number: Mapped[str] = mapped_column(String(18), default="")
    ifsc: Mapped[str] = mapped_column(String(11), default="")
    upi: Mapped[str] = mapped_column(String(80), default="")
    pan: Mapped[str] = mapped_column(String(10), default="")
    gstin: Mapped[str] = mapped_column(String(15), default="")


class Helper(Base):
    """Someone a worker brings along. They go into customers' homes, so our team checks them too."""

    __tablename__ = "helpers"

    id: Mapped[int] = mapped_column(primary_key=True)
    partner_id: Mapped[int] = mapped_column(ForeignKey("partners.user_id"), index=True)
    name: Mapped[str] = mapped_column(String(80))
    phone: Mapped[str] = mapped_column(String(20))
    status: Mapped[str] = mapped_column(String(12), default="pending")  # pending | approved | rejected


class Settlement(Base):
    """Money that moved between a worker and Fixora outside of jobs."""

    __tablename__ = "settlements"
    __table_args__ = (UniqueConstraint("partner_id", "note"),)  # the same transfer can't be recorded twice

    id: Mapped[int] = mapped_column(primary_key=True)
    partner_id: Mapped[int] = mapped_column(ForeignKey("partners.user_id"), index=True)
    amount: Mapped[int] = mapped_column(Integer)  # above zero: they paid Fixora; below: Fixora paid them
    note: Mapped[str] = mapped_column(String(60))  # payment or bank reference
    created_at: Mapped[datetime] = mapped_column(DateTime, default=lambda: datetime.now(timezone.utc))
