"""User and OTP tables."""
from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, DateTime, ForeignKey, Integer, String, false, text
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


def _now() -> datetime:
    return datetime.now(timezone.utc)


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(primary_key=True)
    # Someone who signed up by email has no number until they add one (needed to book or work).
    phone: Mapped[str | None] = mapped_column(String(20), unique=True, index=True, nullable=True)
    # Proven to be theirs, unlike `email`, which is only where invoices go.
    login_email: Mapped[str | None] = mapped_column(String(120), unique=True, index=True, nullable=True)
    name: Mapped[str] = mapped_column(String(80), default="")
    email: Mapped[str] = mapped_column(String(120), default="")
    role: Mapped[str] = mapped_column(String(20), default="customer")  # customer | partner
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_now)
    wallet: Mapped[int] = mapped_column(Integer, default=0, server_default=text("0"))  # rupees; see services/wallet.py
    plus_until: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
    referral_code: Mapped[str | None] = mapped_column(String(12), unique=True, index=True, nullable=True)
    referred_by: Mapped[int | None] = mapped_column(ForeignKey("users.id", name="fk_users_referred_by"), nullable=True, index=True)
    referral_rewarded: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())
    offers_off: Mapped[list] = mapped_column(JSON, default=list, server_default=text("'[]'"))  # channels they don't want offers on
    deleted_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)  # see services/closing.py
    blocked_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)  # by an admin: can't log in

    @property
    def is_plus(self) -> bool:
        return self.plus_until is not None and self.plus_until > _now().replace(tzinfo=None)


class OtpCode(Base):
    __tablename__ = "otp_codes"

    id: Mapped[int] = mapped_column(primary_key=True)
    sent_to: Mapped[str] = mapped_column(String(120), index=True)  # phone number or email address
    code: Mapped[str] = mapped_column(String(6))
    expires_at: Mapped[datetime] = mapped_column(DateTime)
    used: Mapped[bool] = mapped_column(Boolean, default=False)
    by_sms: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())  # Twilio knows the code, we don't
    by_whatsapp: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())
    by_email: Mapped[bool] = mapped_column(Boolean, default=False, server_default=false())
    tries: Mapped[int] = mapped_column(Integer, default=0, server_default=text("0"))
    created_at: Mapped[datetime] = mapped_column(DateTime, default=_now, server_default=text("'2000-01-01 00:00:00'"))
