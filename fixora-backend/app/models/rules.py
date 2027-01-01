"""What the owner decides on the Settings page. There is one row, made by migration 0010."""
from sqlalchemy import Integer, String
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class Rules(Base):
    __tablename__ = "rules"

    id: Mapped[int] = mapped_column(Integer, primary_key=True)  # always 1

    visit_fee: Mapped[int] = mapped_column(Integer, default=49)
    gst_percent: Mapped[int] = mapped_column(Integer, default=18)
    platform_fee_percent: Mapped[int] = mapped_column(Integer, default=18)  # Fixora's share of each job; the worker gets the rest

    # Fixora Plus members pay no visit fee and get this off every booking.
    plus_percent: Mapped[int] = mapped_column(Integer, default=10)
    plus_max: Mapped[int] = mapped_column(Integer, default=400)
    plus_price_3m: Mapped[int] = mapped_column(Integer, default=179)
    plus_price_12m: Mapped[int] = mapped_column(Integer, default=499)

    referral_reward: Mapped[int] = mapped_column(Integer, default=150)  # to each of the two friends
    online_cashback: Mapped[int] = mapped_column(Integer, default=25)

    # For invoices. They are only called tax invoices once there is a GST number.
    company_name: Mapped[str] = mapped_column(String(80), default="Fixora")
    company_address: Mapped[str] = mapped_column(String(200), default="")
    company_gstin: Mapped[str] = mapped_column(String(15), default="")
