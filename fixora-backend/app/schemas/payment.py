from typing import Literal

from pydantic import Field

from app.schemas.booking import CamelModel, UtcTime


class PaymentIn(CamelModel):
    purpose: Literal["booking", "tip", "topup", "plus"]
    method: Literal["online", "wallet"] = "online"
    booking_code: str | None = None  # for booking and tip
    amount: int | None = Field(default=None, ge=10, le=10_000)  # for tip and topup; otherwise we decide
    plan: Literal["3m", "12m"] | None = None  # for plus


class PaymentOut(CamelModel):
    ref: str
    status: str
    amount: int
    url: str  # where to pay; empty when paid from the wallet


class WalletEntryOut(CamelModel):
    amount: int
    label: str
    created_at: UtcTime


class ReferralOut(CamelModel):
    code: str
    reward: int
    joined: int  # friends who used the code
    earned: int
    can_enter_code: bool


class PlanOut(CamelModel):
    id: str
    days: int
    price: int


class AccountOut(CamelModel):
    """Everything the app shows about the account besides the profile."""

    wallet: int
    entries: list[WalletEntryOut]  # latest 50
    plus_until: UtcTime | None
    plus_plans: list[PlanOut]
    referral: ReferralOut
    unread: int
    online_payments: bool
    test_payments: bool  # no real money moves
    online_cashback: int


class ReferralIn(CamelModel):
    code: str = Field(min_length=4, max_length=12)


class NotificationOut(CamelModel):
    id: int
    title: str
    body: str
    link: str
    read: bool
    created_at: UtcTime


class TicketIn(CamelModel):
    topic: str = Field(min_length=2, max_length=60)
    message: str = Field(min_length=5, max_length=2000)
    booking_code: str | None = None


class TicketOut(CamelModel):
    id: int
    topic: str
    message: str
    booking_code: str | None
    status: str
    reply: str
    created_at: UtcTime
