"""Photos uploaded on the admin website.

Kept in the database because a free server loses its files whenever it restarts. The website makes
them small first, so a few hundred take less room than the bookings will.
"""
from datetime import datetime, timezone

from sqlalchemy import DateTime, LargeBinary, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Photo(Base):
    __tablename__ = "photos"

    id: Mapped[str] = mapped_column(String(32), primary_key=True)  # from the photo itself, so the same one is kept once
    data: Mapped[bytes] = mapped_column(LargeBinary)
    created_at: Mapped[datetime] = mapped_column(DateTime, default=lambda: datetime.now(timezone.utc))
