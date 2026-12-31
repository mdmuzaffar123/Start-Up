from typing import Literal

from pydantic import Field

from app.schemas.booking import CamelModel, UtcTime


class PaymentIn(CamelModel):
    purpose: Literal["booking", "tip", "topup", "plus", "gift", "settle"]
    method: Literal["online", "wallet"] = "online"
    booking_code: str | None = None  # for booking and tip
    amount: int | None = Field(default=None, ge=10, le=10_000)  # for tip, topup and gift; otherwise we decide
    plan: Literal["3m", "12m"] | None = None  # for plus
    design: Literal["classic", "birthday", "festival", "thanks"] = "classic"  # for gift
    message: str = Field(default="", max_length=120)  # for gift


class PaymentOut(CamelModel):
    ref: str
    status: str
    amount: int
    provider: str  # razorpay | demo | wallet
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
    gift_cards: bool  # can be bought on this server
    offers_off: list[str]
    customer_rating: float | None  # from professionals
    customer_ratings: int


class GiftCardOut(CamelModel):
    code: str
    amount: int
    design: str
    message: str
    status: str  # ready | redeemed
    created_at: UtcTime


class RedeemIn(CamelModel):
    code: str = Field(min_length=8, max_length=30)


class RedeemOut(CamelModel):
    amount: int


Channel = Literal["whatsapp", "push", "email", "sms", "calls"]


class SettingsIn(CamelModel):
    offers_off: list[Channel] = Field(max_length=5)


class DeleteIn(CamelModel):
    confirm: Literal[True]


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
