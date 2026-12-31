"""Shapes for changing services, prices and categories on the admin website."""
from typing import Annotated, Literal

from pydantic import Field, model_validator

from app.schemas.booking import CamelModel, _text

# What the app can draw. An icon or colour it doesn't know would break its screens.
Icon = Literal["broom", "tap", "bolt", "ac", "hammer", "roller", "bug", "scissors", "sofa", "wrench", "truck", "sparkle", "home", "gift"]
Tint = Literal["clean", "plumb", "elec", "ac", "carp", "paint", "pest", "salon"]
Price = Annotated[int, Field(ge=1, le=500_000)]
PhotoPath = Annotated[str, Field(pattern=r"^/photos/[0-9a-f]{32}\.jpg$")]


class PackageIn(CamelModel):
    name: _text(2, 60)
    desc: _text(0, 200) = ""
    price: Price


class ServiceIn(CamelModel):
    category_slug: str
    name: _text(3, 60)
    duration_label: _text(2, 20)
    meta: _text(0, 80) = ""
    price: Price | None = None  # not needed with packages: the first one's price is used
    strike: Price | None = None
    included: list[_text(2, 120)] = Field(min_length=1, max_length=12)
    packages: list[PackageIn] = Field(default=[], max_length=6)
    popular: bool = False
    image: PhotoPath | None = None  # null: the photo that comes with the app, or the category's icon
    clear_rating: bool = False  # drop a sample rating, so the app shows "New"

    @model_validator(mode="after")
    def _prices(self):
        if len({p.name.lower() for p in self.packages}) != len(self.packages):
            raise ValueError("Two packages have the same name")
        if self.packages:
            self.price = self.packages[0].price
        if self.price is None:
            raise ValueError("Add a price")
        return self


class CategoryIn(CamelModel):
    label: _text(2, 24)
    icon: Icon
    tint: Tint
    image: PhotoPath | None = None


class PricesIn(CamelModel):
    prices: dict[str, Price] = Field(min_length=1, max_length=500)


class OrderIn(CamelModel):
    ids: list[str] = Field(min_length=1, max_length=500)


class AdminPackage(CamelModel):
    name: str
    desc: str
    price: int


class AdminService(CamelModel):
    id: str
    category_slug: str
    name: str
    meta: str
    duration_label: str
    price: int
    strike: int | None
    rating: float
    reviews: str
    popular: bool
    included: list[str]
    packages: list[AdminPackage]
    image: str | None
    hidden: bool
    built_in: bool = False  # came with the app, which has a photo for it
    jobs: int = 0  # finished, ever


class AdminCategory(CamelModel):
    slug: str
    label: str
    icon: str
    tint: str
    image: str | None
    hidden: bool
    built_in: bool = False
    workers: int = 0  # approved, with this skill


class Rules(CamelModel):
    """What turns a price into a bill, to show what a price means while it is being typed."""

    visit_fee: int
    gst_percent: int
    platform_fee_percent: int


class CatalogOut(CamelModel):
    categories: list[AdminCategory]
    services: list[AdminService]
    rules: Rules
