"""What the admin website needs to know: who may use it, who opened the app, and what admins changed."""
from datetime import date as date_, datetime, timezone

from sqlalchemy import JSON, Boolean, Date, DateTime, ForeignKey, Index, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Visit(Base):
    """One phone or browser that opened the app on one day."""

    __tablename__ = "visits"
    __table_args__ = (Index("ix_visits_user_day", "user_id", "day"),)

    day: Mapped[date_] = mapped_column(Date, primary_key=True)  # Indian date
    visitor: Mapped[str] = mapped_column(String(36), primary_key=True)  # a random id the app made up
    user_id: Mapped[int | None] = mapped_column(ForeignKey("users.id"), nullable=True)  # once they log in


class AdminLog(Base):
    """Every change an admin makes. Never edited or deleted."""

    __tablename__ = "admin_log"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    admin_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    action: Mapped[str] = mapped_column(String(300))
    link: Mapped[str] = mapped_column(String(60), default="")  # page of the admin website it's about
    created_at: Mapped[datetime] = mapped_column(DateTime, default=lambda: datetime.now(timezone.utc))


class Staff(Base):
    """Someone the owner lets into the admin website. Owners themselves are in ADMIN_PHONES and ADMIN_EMAILS."""

    __tablename__ = "staff"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    phone: Mapped[str] = mapped_column(String(20), unique=True)  # they log in with it, like in the app
    name: Mapped[str] = mapped_column(String(80))
    areas: Mapped[list] = mapped_column(JSON)  # what they may open: AREAS in app/api/access.py
    off: Mapped[bool] = mapped_column(Boolean, default=False)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=lambda: datetime.now(timezone.utc))
