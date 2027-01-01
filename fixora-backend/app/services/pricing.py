"""The one place a booking's price is decided.

The app computes the same numbers to preview the bill (`src/store/cart.ts`), and so does the admin
website (`src/bill.ts`), but only this result is saved. Integer rupees and half-up rounding
everywhere, so they always agree. The owner sets the fees and percentages on the Settings page.
"""
from dataclasses import dataclass

from sqlalchemy.orm import Session

from app.models.rules import Rules


def rules(db: Session) -> Rules:
    return db.get_one(Rules, 1)


@dataclass(frozen=True)
class Bill:
    item_total: int
    visit_fee: int
    coupon_discount: int
    discount: int  # that and Plus together
    tax: int
    total: int


def percent(amount: int, pct: int) -> int:
    """Percentage of a non-negative amount, rounded half up."""
    return (amount * pct + 50) // 100


def partner_payout(r: Rules, item_total: int) -> int:
    """From the undiscounted price: Fixora pays for coupons (services/coupons.py)."""
    return item_total - percent(item_total, r.platform_fee_percent)


def compute_bill(r: Rules, item_total: int, coupon_off: int, is_plus: bool) -> Bill:
    """`coupon_off` comes from coupons.discount(). At least ₹1 is left to pay, which online payments need."""
    visit_fee = 0 if is_plus else r.visit_fee
    most = item_total + visit_fee - 1
    coupon_discount = min(coupon_off, most)
    plus_discount = min(r.plus_max, percent(item_total, r.plus_percent), most - coupon_discount) if is_plus else 0
    discount = coupon_discount + plus_discount
    taxable = item_total + visit_fee - discount
    tax = percent(taxable, r.gst_percent)
    return Bill(item_total, visit_fee, coupon_discount, discount, tax, taxable + tax)
