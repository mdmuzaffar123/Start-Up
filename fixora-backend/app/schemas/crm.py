"""Shapes for the admin website."""
from datetime import date as date_

from pydantic import Field

from app.schemas.booking import BookingItemOut, CamelModel, UtcTime

# --- Dashboard


class Totals(CamelModel):
    sales: int  # what customers were charged for finished jobs, with GST
    workers: int
    gst: int
    income: int  # Fixora's own: sales, less the workers' pay and GST
    discounts: int  # already taken off `sales`
    tips: int  # to workers, on top of `sales`
    unpaid: int  # part of `sales` the customer hasn't paid yet
    plus: int  # memberships sold; not part of `income`
    rewards: int  # wallet money given as cashback and for referrals; not taken off `income`
    jobs: int
    bookings: int
    cancelled: int  # of those bookings
    new_customers: int
    visitors: int


class Bucket(CamelModel):
    key: str  # "14" (hour), "2026-12-31" or "2026-12"
    sales: int = 0
    workers: int = 0
    gst: int = 0
    income: int = 0
    jobs: int = 0
    new_customers: int = 0
    visitors: int = 0


class ReportBucket(Bucket):
    bookings: int = 0
    cancelled: int = 0  # of those bookings
    discounts: int = 0
    plus: int = 0
    rewards: int = 0


class RankRow(CamelModel):
    name: str
    jobs: int
    amount: int


class DashboardOut(CamelModel):
    by: str  # hour | day | month
    totals: Totals
    before: Totals
    buckets: list[Bucket]
    services: list[RankRow]
    areas: list[RankRow]


class TodayVisit(CamelModel):
    code: str
    time: str
    status: str
    customer: str
    worker: str | None
    service: str
    more: int  # other services in the same visit


class Attention(CamelModel):
    no_worker: int
    workers_waiting: int
    helpers_waiting: int
    messages: int
    refunds: int
    to_pay: int
    to_pay_amount: int
    unpaid: int
    unpaid_amount: int


class BusyCell(CamelModel):
    weekday: int  # 0 is Monday
    time: str
    visits: int


class NowOut(CamelModel):
    today: date_
    visits: list[TodayVisit]
    attention: Attention
    workers_online: int
    workers: int
    customers: int
    busy: list[BusyCell]


# --- Bookings


class BookingRow(CamelModel):
    code: str
    status: str
    date: date_
    time: str
    contact_name: str
    area: str
    service: str
    more: int
    worker: str | None
    total: int
    payment_status: str
    rating: int | None


class Page[T](CamelModel):
    total: int
    rows: list[T]


class PaymentRow(CamelModel):
    purpose: str
    amount: int
    status: str
    provider: str
    created_at: UtcTime


class TicketRow(CamelModel):
    id: int
    topic: str
    message: str
    reply: str
    status: str
    created_at: UtcTime


class BookingDetail(CamelModel):
    code: str
    status: str
    history: dict[str, str]
    created_at: UtcTime
    date: date_
    time: str
    items: list[BookingItemOut]
    customer_id: int
    contact_name: str
    phone: str
    address: str
    lat: float | None
    lng: float | None
    worker_id: int | None
    worker: str | None
    worker_phone: str | None
    payment_method: str
    payment_status: str
    coupon: str | None
    item_total: int
    visit_fee: int
    discount: int
    tax: int
    total: int
    tip: int
    payout: int | None  # None for staff who don't see money
    income: int | None
    rating: int | None
    review_tags: list[str]
    review: str
    customer_rating: int | None
    payments: list[PaymentRow]
    tickets: list[TicketRow]
    slots: dict[date_, list[str]]  # times it can be moved to; empty once it can't change


class WorkerChoice(CamelModel):
    user_id: int
    name: str
    online: bool
    rating: float | None
    jobs: int
    km: int | None
    busy: bool  # has another job at that time


class AssignIn(CamelModel):
    partner_id: int


# --- Customers


class CustomerRow(CamelModel):
    id: int
    name: str
    phone: str
    email: str
    joined: UtcTime
    bookings: int
    spent: int
    last_visit: date_ | None
    is_plus: bool
    blocked: bool


class WalletRow(CamelModel):
    amount: int
    label: str
    created_at: UtcTime


class CustomerDetail(CustomerRow):
    wallet: int
    plus_until: UtcTime | None
    invited: int
    rating: float | None  # from workers
    last_opened: date_ | None  # the app
    addresses: list[str]
    jobs: list[BookingRow]
    wallet_history: list[WalletRow]
    tickets: list[TicketRow]
    also_worker: bool


# --- Workers


class WorkerRow(CamelModel):
    user_id: int
    name: str
    phone: str
    trades: list[str]
    status: str
    online: bool
    pincode: str
    joined: UtcTime
    jobs: int
    earned: int | None  # None for staff who don't see money
    rating: float | None
    owed: int | None  # to Fixora; negative: we owe them


class HelperRow(CamelModel):
    id: int
    name: str
    phone: str
    status: str


class SettlementRow(CamelModel):
    amount: int
    note: str
    created_at: UtcTime


class ReviewRow(CamelModel):
    code: str
    rating: int
    review: str
    tags: list[str]
    date: date_


class WorkerDetail(WorkerRow):
    experience_years: int
    aadhaar_last4: str
    travel_km: int
    training: int  # lessons done
    pay_to: str  # only when we owe them
    has_bank: bool
    helpers: list[HelperRow]
    jobs_list: list[BookingRow]
    settlements: list[SettlementRow]
    reviews: list[ReviewRow]


class LogRow(CamelModel):
    id: int
    admin: str
    action: str
    link: str
    created_at: UtcTime


class MoveIn(CamelModel):
    date: date_
    time: str = Field(max_length=5)
