"""A customer's saved addresses."""
from sqlalchemy import Boolean, Float, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Address(Base):
    __tablename__ = "addresses"

    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    label: Mapped[str] = mapped_column(String(30))  # Home, Office...
    line: Mapped[str] = mapped_column(String(160))  # flat, building, street: private until a worker accepts
    area: Mapped[str] = mapped_column(String(100))  # locality and city: shown on open jobs
    pincode: Mapped[str] = mapped_column(String(6))
    # Where it is on the map, if the customer's phone could tell.
    lat: Mapped[float | None] = mapped_column(Float, nullable=True)
    lng: Mapped[float | None] = mapped_column(Float, nullable=True)
    is_default: Mapped[bool] = mapped_column(Boolean, default=False)
