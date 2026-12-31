"""User and OTP tables."""
from datetime import datetime, timezone

from sqlalchemy import Boolean, DateTime, ForeignKey, Integer, String, false, text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


def _now() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    phone: Mapped[str] = mapped_column(String(20), unique=True, index=True)
    name: Mapped[str] = mapped_column(String(80), default="")
    email: Mapped[str] = mapped_column(String(120), default="")
    role: Mapped[str] = mapped_column(String(20), default="customer")  # customer | partner
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_now)
    wallet: Mapped[int] = mapped_column(Integer, default=0, server_default=text("0"))  # rupees; see services/wallet.py
    plus_until: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    referral_code: Mapped[str | None] = mapped_column(String(12), unique=True, index=True, nullable=True)
    referred_by: Mapped[int | None] = mapped_column(ForeignKey("users.id", name="fk_users_referred_by"), nullable=True, index=True)
    referral_rewarded: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())

    @property
    def is_plus(self) -> bool:
        return self.plus_until is not None and self.plus_until > _now().replace(tzinfo=None)


class OtpCode(Base):
    __tablename__ = "otp_codes"

    id: Mapped[int] = mapped_column(primary_key=True)
    phone: Mapped[str] = mapped_column(String(20), index=True)
    code: Mapped[str] = mapped_column(String(6))
    expires_at: Mapped[datetime] = mapped_column(DateTime)
    used: Mapped[bool] = mapped_column(Boolean, default=False)
    by_sms: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())  # Twilio knows the code, we don't
    by_whatsapp: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())
    tries: Mapped[int] = mapped_column(Integer, default=0, server_default=text("0"))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_now, server_default=text("'2000-01-01 00:00:00'"))
