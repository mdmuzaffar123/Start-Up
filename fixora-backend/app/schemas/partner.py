"""Partner app shapes. Open jobs deliberately leave out who and exactly where."""
from datetime import date as date_
from typing import Literal

from pydantic import Field

from app.schemas.booking import BookingItemOut, CamelModel, _text


class PartnerIn(CamelModel):
    name: _text(3, 80)
    trades: list[str] = Field(min_length=1, max_length=20)
    experience_years: int = Field(ge=0, le=60)
    pincode: str = Field(pattern=r"^[1-9][0-9]{5}$")
    aadhaar_last4: str = Field(pattern=r"^[0-9]{4}$")
    consent: Literal[True]  # policies and background check


class PartnerOut(CamelModel):
    name: str
    phone: str
    trades: list[str]
    experience_years: int
    pincode: str
    status: str
    online: bool


class OnlineIn(CamelModel):
    online: bool


class StartIn(CamelModel):
    start_code: str = Field(pattern=r"^[0-9]{4}$")


class CompleteIn(CamelModel):
    payment_collected: bool


class RateCustomerIn(CamelModel):
    rating: int = Field(ge=1, le=5)


class LocationIn(CamelModel):
    lat: float = Field(ge=-90, le=90)
    lng: float = Field(ge=-180, le=180)


class OpenJobOut(CamelModel):
    code: str
    date: date_
    time: str
    area: str
    items: list[BookingItemOut]
    payout: int
    distance_km: int | None = None  # rounded, so it doesn't give away the exact address


class MyJobOut(OpenJobOut):
    status: str
    history: dict[str, str]
    total: int  # what the customer pays
    payment_status: str
    tip: int
    rating: int | None
    customer_rating: int | None  # ours, of them
    # Only while the job is on; null once it is finished or cancelled.
    customer_name: str | None = None
    customer_phone: str | None = None
    address: str | None = None
    lat: float | None = None
    lng: float | None = None


class JobsOut(CamelModel):
    open: list[OpenJobOut]
    mine: list[MyJobOut]


class DayEarning(CamelModel):
    date: date_
    amount: int


class EarningsOut(CamelModel):
    today: int  # earnings include tips
    week: int
    week_jobs: int
    days: list[DayEarning]  # Monday to Sunday of this week
    all_time: int
    jobs_done: int
    rating: float | None
    collected: int  # money taken from customers by hand
    owed_to_fixora: int  # negative: Fixora owes the worker
