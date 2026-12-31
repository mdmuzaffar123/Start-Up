from datetime import date as date_

from pydantic import Field

from app.schemas.booking import CamelModel


class AdminPartner(CamelModel):
    user_id: int
    name: str
    phone: str
    trades: list[str]
    experience_years: int
    pincode: str
    aadhaar_last4: str
    status: str


class AdminBooking(CamelModel):
    code: str
    status: str
    date: date_
    time: str
    contact_name: str
    phone: str
    area: str
    total: int
    payment_status: str
    partner_name: str | None
    rating: int | None


class AdminTicket(CamelModel):
    id: int
    topic: str
    message: str
    booking_code: str | None
    status: str
    reply: str
    phone: str
    name: str


class AdminRefund(CamelModel):
    ref: str
    amount: int
    status: str
    provider_payment: str | None


class AdminOut(CamelModel):
    customers: int
    bookings_total: int
    completed: int
    revenue: int  # paid by customers for finished jobs, before paying workers
    partners: list[AdminPartner]
    bookings: list[AdminBooking]
    tickets: list[AdminTicket]
    refunds: list[AdminRefund]


class ReplyIn(CamelModel):
    reply: str = Field(min_length=2, max_length=2000)
