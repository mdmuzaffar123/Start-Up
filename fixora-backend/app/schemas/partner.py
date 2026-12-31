"""Partner app shapes. Open jobs deliberately leave out who and exactly where."""
from datetime import date as date_
from typing import Annotated, Literal

from pydantic import BeforeValidator, Field, model_validator

from app.schemas.auth import Phone
from app.schemas.booking import BookingItemOut, CamelModel, UtcTime, _text

PINCODE = r"^[1-9][0-9]{5}$"
Lesson = Literal["app", "arrive", "customer", "safety", "money"]


def _code(pattern: str):
    """Letters and digits from a card or passbook; may be left empty."""
    tidy = BeforeValidator(lambda v: "".join(v.split()).upper() if isinstance(v, str) else v)
    return Annotated[str, tidy, Field(pattern=f"^({pattern})?$")]


class PartnerIn(CamelModel):
    name: _text(3, 80)
    trades: list[str] = Field(min_length=1, max_length=20)
    experience_years: int = Field(ge=0, le=60)
    pincode: str = Field(pattern=PINCODE)
    aadhaar_last4: str = Field(pattern=r"^[0-9]{4}$")
    consent: Literal[True]  # policies and background check


class PartnerChangeIn(CamelModel):
    experience_years: int | None = Field(default=None, ge=0, le=60)
    pincode: str | None = Field(default=None, pattern=PINCODE)
    travel_km: Literal[5, 10, 15, 25] | None = None


class BankIn(CamelModel):
    """A bank account, a UPI ID, or both. PAN and GST are optional.

    Null for the account number or PAN keeps the saved one: the app can't send back what it never saw.
    """

    account_name: str = Field(default="", max_length=80)
    account_number: _code(r"[0-9]{9,18}") | None = ""
    ifsc: _code(r"[A-Z]{4}0[A-Z0-9]{6}") = ""
    upi: Annotated[str, BeforeValidator(lambda v: v.strip().lower() if isinstance(v, str) else v), Field(max_length=80, pattern=r"^([a-z0-9._-]{2,}@[a-z][a-z0-9]+)?$")] = ""
    pan: _code(r"[A-Z]{5}[0-9]{4}[A-Z]") | None = ""
    gstin: _code(r"[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][0-9A-Z]Z[0-9A-Z]") = ""

    @model_validator(mode="after")
    def _enough(self):
        self.account_name = self.account_name.strip()
        number = self.account_number != ""
        account = [self.account_name, number, self.ifsc]
        if any(account[1:]) and not all(account):
            raise ValueError("A bank account needs the name, number and IFSC code")
        if not number and not self.upi:
            raise ValueError("Add a bank account or a UPI ID")
        return self


class BankOut(CamelModel):
    account_name: str
    account_last4: str
    ifsc: str
    upi: str
    pan_last4: str
    gstin: str


class LessonIn(CamelModel):
    lesson: Lesson


class HelperIn(CamelModel):
    name: _text(3, 80)
    phone: Phone
    agreed: Literal[True]  # the helper knows we'll have their number and check them


class HelperOut(CamelModel):
    id: int
    name: str
    phone: str
    status: str


class PartnerOut(CamelModel):
    name: str
    phone: str
    trades: list[str]
    experience_years: int
    pincode: str
    status: str
    online: bool
    travel_km: int
    training_done: list[str]
    bank: BankOut | None = None
    helpers: list[HelperOut] = []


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


class SettlementOut(CamelModel):
    amount: int  # above zero: the worker paid Fixora
    note: str
    created_at: UtcTime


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
    settlements: list[SettlementOut]  # latest 20
