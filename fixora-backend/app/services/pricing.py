"""The one place a booking's price is decided.

The app computes the same numbers to preview the bill (`src/store/cart.ts`), but
only this result is saved. Integer rupees and half-up rounding on both sides, so
the two always agree.
"""
from dataclasses import dataclass

GST_PERCENT = 18
VISIT_FEE = 49

FIRST_BOOKING_COUPON = "FIXORA20"
COUPON_PERCENT = 20
COUPON_MAX = 400

# Fixora's share of each job, from the undiscounted price: Fixora pays for coupons.
PLATFORM_FEE_PERCENT = 18

# TODO: replace with a real membership check once Plus can be bought. The app
# currently shows every customer as a Plus member, with the visit fee waived.
EVERYONE_IS_PLUS = True


@dataclass(frozen=True)
class Bill:
    item_total: int
    visit_fee: int
    discount: int
    tax: int
    method_discount: int
    total: int


def percent(amount: int, pct: int) -> int:
    """Percentage of a non-negative amount, rounded half up."""
    return (amount * pct + 50) // 100


def partner_payout(item_total: int) -> int:
    return item_total - percent(item_total, PLATFORM_FEE_PERCENT)


def compute_bill(item_total: int, coupon: str | None, payment_method: str) -> Bill:
    visit_fee = 0 if EVERYONE_IS_PLUS else VISIT_FEE
    discount = min(COUPON_MAX, percent(item_total, COUPON_PERCENT)) if coupon == FIRST_BOOKING_COUPON else 0
    taxable = item_total + visit_fee - discount
    tax = percent(taxable, GST_PERCENT)
    subtotal = taxable + tax

    if payment_method == "upi":
        method_discount = min(25, subtotal)
    elif payment_method == "card":
        method_discount = min(150, percent(subtotal, 10))
    else:
        method_discount = 0

    return Bill(item_total, visit_fee, discount, tax, method_discount, subtotal - method_discount)
