"""Workers (professionals) who carry out bookings."""
from datetime import datetime, timezone

from sqlalchemy import JSON, Boolean, DateTime, Float, ForeignKey, Integer, String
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
    # When they agreed to the policies and the background check.
    consented_at: Mapped[datetime] = mapped_column(DateTime, default=lambda: datetime.now(timezone.utc))
