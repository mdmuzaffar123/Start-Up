"""The app's home page: what each kind of section holds, and what the app is sent."""
from datetime import date as date_
from typing import Annotated, Literal

from pydantic import Field, StringConstraints, model_validator

from app.schemas.admin_catalog import PhotoPath
from app.schemas.booking import CamelModel, _text

# Photos inside the app (fixora-app/src/data/photos.ts). One it doesn't have would show as an empty box.
AppPhoto = Literal[
    "ac-service", "bath-fitting", "bathroom", "blow-dry", "carpenter", "cleaner", "couple", "deep-2bhk", "drain-block", "drill-hang", "facial",
    "fan-install", "fridge", "furniture-assembly", "general-pest", "kitchen", "light-install", "manicure", "massage", "mens-grooming", "mosquito",
    "party-makeup", "plumber", "room-painting", "sofa", "string-lights", "switch-socket", "tall-bathroom", "tall-painting", "tall-wood", "tap-leak",
    "team", "wall-touchup", "washing-machine", "waterproofing", "wood-polish",
]
Photo = AppPhoto | PhotoPath | None  # None: the photo of the service or category it opens
PAGES = ("/services", "/(tabs)/plus", "/refer", "/gift-cards")
Link = Annotated[str, Field(pattern=r"^(/(service|category)/[a-z0-9-]{1,60}|/services|/\(tabs\)/plus|/refer|/gift-cards)$")]
Scene = Literal["fireworks", "lamps", "sun", "rain"]
Color = Literal["green", "black", "sky", "pink", "peach", "sand", "lilac"]
# Letters that the banner's font has and can drop in one by one.
BigWord = Annotated[str, StringConstraints(strip_whitespace=True, to_upper=True, pattern=r"^[A-Za-z0-9 &!'%]{1,10}$")]


class Dated(CamelModel):
    starts_on: date_ | None = None  # Indian dates; both days count
    ends_on: date_ | None = None

    @model_validator(mode="after")
    def _in_order(self):
        if self.starts_on and self.ends_on and self.ends_on < self.starts_on:
            raise ValueError("The last day is before the first")
        return self


class Greeting(Dated):
    line1: BigWord
    line2: BigWord
    note: Annotated[str, StringConstraints(strip_whitespace=True, to_upper=True, pattern=r"^[A-Za-z0-9 &!',.%-]{1,22}$")]
    scene: Scene


class GreetingContent(CamelModel):
    own: Greeting | None = None  # None, or outside its dates: the season's greeting, which the app has


class Card(CamelModel):
    label: _text(2, 30)
    photo: Photo = None
    link: Link


class CardsContent(CamelModel):
    cards: list[Card] = Field(min_length=1, max_length=10)


class Slide(Dated):
    eyebrow: _text(0, 24) = ""
    title: _text(2, 40)
    note: _text(0, 40) = ""
    cta: _text(2, 12)
    photo: Photo = None
    color: Color
    link: Link
    coupon: str | None = None  # shown only while that offer runs; tapping the card puts it in the cart


class SlidesContent(CamelModel):
    slides: list[Slide] = Field(min_length=1, max_length=8)


class BigCard(CamelModel):
    title: _text(2, 24)
    note: _text(0, 40) = ""
    detail: _text(0, 24) = ""
    photo: Photo = None
    service: str


class BigContent(CamelModel):
    cards: list[BigCard] = Field(min_length=1, max_length=6)


class ServicesContent(CamelModel):
    look: Literal["shelf", "tiles"]
    category: str | None = None  # everything in it, or:
    ids: list[str] = Field(default=[], max_length=15)

    @model_validator(mode="after")
    def _some(self):
        if self.category:
            self.ids = []
        elif not self.ids:
            raise ValueError("Choose at least one service")
        elif len(set(self.ids)) != len(self.ids):
            raise ValueError("A service is in the list twice")
        return self


class Nothing(CamelModel):
    pass


CONTENT: dict[str, type[CamelModel]] = {
    "greeting": GreetingContent, "cards": CardsContent, "slides": SlidesContent, "big": BigContent, "services": ServicesContent,
    "categories": Nothing, "popular": Nothing, "again": Nothing, "ac": Nothing,
}


class SectionIn(CamelModel):
    title: _text(0, 40) = ""
    note: _text(0, 80) = ""
    content: dict


class AdminSection(CamelModel):
    id: str
    kind: str
    title: str
    note: str
    content: dict
    hidden: bool


class SectionOut(CamelModel):
    """Ready to show: nothing hidden, ended or empty. `popular` arrives as `services`."""

    id: str
    kind: str
    title: str
    note: str
    look: str | None = None
    services: list[str] = []
    more: str | None = None
    cards: list[dict] = []


class HomeOut(CamelModel):
    greeting: dict | None
    sections: list[SectionOut]
