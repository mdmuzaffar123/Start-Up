"""Shapes for discount codes, for the app and for the admin website."""
from datetime import date as date_
from typing import Annotated, Literal

from pydantic import Field, StringConstraints, model_validator

from app.schemas.booking import CamelModel

Code = Annotated[str, StringConstraints(strip_whitespace=True, to_upper=True, pattern=r"^[A-Za-z0-9]{3,20}$")]
Rupees = Annotated[int, Field(ge=1, le=100_000)]
Times = Annotated[int, Field(ge=1, le=1_000_000)]


class CouponOut(CamelModel):
    """One a customer can use, with what the app needs to work out the discount."""

    code: str
    title: str
    detail: str
    percent: int | None
    max_off: int | None
    amount: int | None
    min_spend: int
    category_slug: str | None


class CouponIn(CamelModel):
    percent: int | None = Field(default=None, ge=1, le=90)
    max_off: Rupees | None = None
    amount: Rupees | None = None
    category_slug: str | None = None
    min_spend: int = Field(default=0, ge=0, le=100_000)
    first_booking: bool = False
    per_customer: Times | None = None
    total_uses: Times | None = None
    starts_on: date_ | None = None
    ends_on: date_ | None = None
    listed: bool = True

    @model_validator(mode="after")
    def _check(self):
        if (self.percent is None) == (self.amount is None):
            raise ValueError("Give either a percentage or an amount")
        if self.percent is None:
            self.max_off = None
        if self.starts_on and self.ends_on and self.ends_on < self.starts_on:
            raise ValueError("The last day is before the first")
        return self


class NewCouponIn(CouponIn):
    code: Code


class AdminCoupon(CouponOut):
    first_booking: bool
    per_customer: int | None
    total_uses: int | None
    starts_on: date_ | None
    ends_on: date_ | None
    listed: bool
    state: Literal["running", "planned", "paused", "ended", "used_up"]
    uses: int = 0  # bookings, without cancelled ones
    jobs: int = 0  # finished ones, and what they brought:
    given: int | None = 0  # taken off; None, like the next two, for staff who don't see money
    sales: int | None = 0  # paid by customers
    income: int | None = 0  # kept by Fixora, after the discount
