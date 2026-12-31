"""Money: online payments and wallet movements."""
from datetime import datetime, timezone

from sqlalchemy import DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Payment(Base):
    """One attempt to pay. Only app/services/payments.py may change its status."""

    __tablename__ = "payments"

    id: Mapped[int] = mapped_column(primary_key=True)
    ref: Mapped[str] = mapped_column(String(40), unique=True, index=True)  # hard to guess; sent to the gateway
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    purpose: Mapped[str] = mapped_column(String(10))  # booking | tip | topup | plus | gift | settle
    booking_id: Mapped[int | None] = mapped_column(ForeignKey("bookings.id"), nullable=True, index=True)
    plan: Mapped[str | None] = mapped_column(String(5), nullable=True)  # which Plus plan
    amount: Mapped[int] = mapped_column(Integer)  # rupees
    # created -> paid -> refund_due -> refunded, or created -> expired
    status: Mapped[str] = mapped_column(String(12), default="created", index=True)
    provider: Mapped[str] = mapped_column(String(10))  # razorpay | demo | wallet
    provider_link: Mapped[str | None] = mapped_column(String(60), nullable=True)
    provider_payment: Mapped[str | None] = mapped_column(String(60), nullable=True)
    url: Mapped[str] = mapped_column(String(300), default="")
    created_at: Mapped[datetime] = mapped_column(DateTime, default=lambda: datetime.now(timezone.utc))


class WalletEntry(Base):
    """History of User.wallet. Amounts are signed; they always add up to the balance."""

    __tablename__ = "wallet_entries"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    amount: Mapped[int] = mapped_column(Integer)
    label: Mapped[str] = mapped_column(String(120))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=lambda: datetime.now(timezone.utc))
