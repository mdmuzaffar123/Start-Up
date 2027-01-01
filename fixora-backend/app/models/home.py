"""The app's home page, one row for each part of it."""
from sqlalchemy import JSON, Boolean, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class HomeSection(Base):
    __tablename__ = "home_sections"

    id: Mapped[str] = mapped_column(String(40), primary_key=True)
    kind: Mapped[str] = mapped_column(String(20))  # decides what `content` holds: see CONTENT in schemas/home.py
    title: Mapped[str] = mapped_column(String(40), default="")
    note: Mapped[str] = mapped_column(String(80), default="")
    content: Mapped[dict] = mapped_column(JSON, default=dict)
    sort: Mapped[int] = mapped_column(Integer, default=0)
    hidden: Mapped[bool] = mapped_column(Boolean, default=False)
