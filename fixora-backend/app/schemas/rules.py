"""Shapes for the owner's settings, and the part of them the app needs."""
import re
from typing import Annotated

from pydantic import AfterValidator, Field

from app.schemas.booking import CamelModel, _text
from app.schemas.payment import PlanOut

GSTIN = re.compile(r"\d{2}[A-Z]{5}\d{4}[A-Z][0-9A-Z]Z[0-9A-Z]")


def _gstin(value: str) -> str:
    value = value.replace(" ", "").upper()
    if value and not GSTIN.fullmatch(value):
        raise ValueError("That isn't a GST number. It has 15 letters and digits.")
    return value


class AppRules(CamelModel):
    """To work out the same bill as the server, and to print on invoices and in the terms."""

    visit_fee: int
    gst_percent: int
    platform_fee_percent: int
    plus_percent: int
    plus_max: int
    plus_plans: list[PlanOut]
    company_name: str
    company_address: str
    company_gstin: str


class SettingsIn(CamelModel):
    visit_fee: int = Field(ge=0, le=999)
    gst_percent: int = Field(ge=0, le=40)
    platform_fee_percent: int = Field(ge=0, le=60)
    plus_percent: int = Field(ge=1, le=50)
    plus_max: int = Field(ge=10, le=5000)
    plus_price_3m: int = Field(alias="plusPrice3m", ge=10, le=9999)
    plus_price_12m: int = Field(alias="plusPrice12m", ge=10, le=9999)
    referral_reward: int = Field(ge=10, le=1000)
    online_cashback: int = Field(ge=0, le=500)
    company_name: _text(2, 80)
    company_address: _text(0, 200)
    company_gstin: Annotated[str, AfterValidator(_gstin)]


class RecentJobs(CamelModel):
    """Jobs finished in the last 30 days, to show what other fees would have brought."""

    jobs: int
    item_total: int
    with_visit_fee: int  # not for Plus members


class SettingsOut(CamelModel):
    rules: SettingsIn
    recent: RecentJobs
