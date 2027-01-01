"""Booking request/response shapes. JSON uses camelCase, like the app."""
from datetime import date as date_, datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, PlainSerializer, StringConstraints
from pydantic.alias_generators import to_camel


class CamelModel(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, from_attributes=True)


# Stored as UTC without a zone; phones need the Z to show it in local time.
UtcTime = Annotated[datetime, PlainSerializer(lambda t: t.isoformat(timespec="seconds") + "Z", return_type=str)]


def _text(low: int, high: int):
    return Annotated[str, StringConstraints(strip_whitespace=True, min_length=low, max_length=high)]


class BookingItemIn(CamelModel):
    service_id: str
    package: str | None = None
    qty: int = Field(ge=1, le=20)


class SlotIn(CamelModel):
    date: date_
    time: str = Field(examples=["11:00"])


class BookingIn(SlotIn):
    items: list[BookingItemIn] = Field(min_length=1, max_length=20)
    contact_name: _text(1, 80)
    address_id: int
    payment_method: Literal["later", "online", "wallet"]  # online is paid after booking, with POST /payments
    coupon: str | None = None
    expected_total: int  # what the customer saw; we refuse rather than charge something else
    client_ref: _text(8, 64)


class RatingIn(CamelModel):
    rating: int = Field(ge=1, le=5)
    tags: list[_text(1, 40)] = Field(default=[], max_length=10)
    review: str = Field(default="", max_length=1000)


class BookingItemOut(CamelModel):
    service_id: str
    name: str
    package: str | None
    price: int
    qty: int


class ProLocation(CamelModel):
    lat: float
    lng: float
    distance_km: float | None
    eta_minutes: int | None


class BookingOut(CamelModel):
    code: str
    status: str
    history: dict[str, str]
    date: date_
    time: str
    items: list[BookingItemOut]
    contact_name: str
    phone: str
    address: str
    payment_method: str
    payment_status: str
    coupon: str | None
    item_total: int
    visit_fee: int
    discount: int
    gst_percent: int
    tax: int
    method_discount: int
    total: int
    tip: int
    lat: float | None
    lng: float | None
    pro_name: str | None
    pro_phone: str | None
    pro_location: ProLocation | None
    start_otp: str
    rating: int | None
