"""The one place a booking's price is decided.

The app computes the same numbers to preview the bill (`src/store/cart.ts`), but
only this result is saved. Integer rupees and half-up rounding on both sides, so
the two always agree.
"""
from dataclasses import dataclass

GST_PERCENT = 18
VISIT_FEE = 49

# Fixora's share of each job, from the undiscounted price: Fixora pays for coupons (services/coupons.py).
PLATFORM_FEE_PERCENT = 18

# Fixora Plus members pay no visit fee and get this off every booking.
PLUS_PERCENT = 10
PLUS_MAX = 400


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


def partner_payout(item_total: int) -> int:
    return item_total - percent(item_total, PLATFORM_FEE_PERCENT)


def compute_bill(item_total: int, coupon_off: int, is_plus: bool) -> Bill:
    """`coupon_off` comes from coupons.discount(). At least ₹1 is left to pay, which online payments need."""
    visit_fee = 0 if is_plus else VISIT_FEE
    most = item_total + visit_fee - 1
    coupon_discount = min(coupon_off, most)
    plus_discount = min(PLUS_MAX, percent(item_total, PLUS_PERCENT), most - coupon_discount) if is_plus else 0
    discount = coupon_discount + plus_discount
    taxable = item_total + visit_fee - discount
    tax = percent(taxable, GST_PERCENT)
    return Bill(item_total, visit_fee, coupon_discount, discount, tax, taxable + tax)
