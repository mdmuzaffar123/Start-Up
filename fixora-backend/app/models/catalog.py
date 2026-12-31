"""Service catalog tables — fields mirror the app's Service/Category types."""
from sqlalchemy import JSON, Boolean, Float, Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Category(Base):
    __tablename__ = "categories"

    slug: Mapped[str] = mapped_column(String(40), primary_key=True)
    label: Mapped[str] = mapped_column(String(60))
    icon: Mapped[str] = mapped_column(String(40))
    tint: Mapped[str] = mapped_column(String(20))
    image: Mapped[str | None] = mapped_column(String(300), nullable=True)  # "/photos/….jpg"; null: the app's own
    sort: Mapped[int] = mapped_column(Integer, default=0)
    hidden: Mapped[bool] = mapped_column(Boolean, default=False)  # from customers


class Service(Base):
    __tablename__ = "services"

    id: Mapped[str] = mapped_column(String(60), primary_key=True)
    category_slug: Mapped[str] = mapped_column(String(40), index=True)
    name: Mapped[str] = mapped_column(String(120))
    meta: Mapped[str] = mapped_column(String(200), default="")
    price: Mapped[int] = mapped_column(Integer)
    strike: Mapped[int | None] = mapped_column(Integer, nullable=True)
    rating: Mapped[float] = mapped_column(Float, default=4.8)
    reviews: Mapped[str] = mapped_column(String(20), default="0")
    icon: Mapped[str] = mapped_column(String(40), default="broom")
    tint: Mapped[str] = mapped_column(String(20), default="clean")
    duration_label: Mapped[str] = mapped_column(String(40), default="")
    popular: Mapped[bool] = mapped_column(Boolean, default=False)
    included: Mapped[list] = mapped_column(JSON, default=list)   # list[str]
    packages: Mapped[list] = mapped_column(JSON, default=list)   # list[{name,desc,price}]; `price` is the first one's
    image: Mapped[str | None] = mapped_column(String(300), nullable=True)  # like a category's
    sort: Mapped[int] = mapped_column(Integer, default=0)
    hidden: Mapped[bool] = mapped_column(Boolean, default=False)  # from customers
