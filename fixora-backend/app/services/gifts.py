"""Buying and redeeming gift cards.

On a live server these stay off until GIFT_CARDS=true: in India, cards that hold money for
later can need RBI approval, so get legal advice before turning them on.
"""
import secrets
from datetime import datetime, timezone

from fastapi import HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.core.config import settings
from app.models.gift import GiftCard
from app.models.payment import Payment
from app.models.user import User
from app.services import wallet
from app.services.notify import notify

ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"
MIN, MAX = 100, 5_000


def new_card(user: User, amount: int, design: str, message: str) -> GiftCard:
    code = "".join(secrets.choice(ALPHABET) for _ in range(12))  # far too many to guess
    return GiftCard(code=code, buyer_id=user.id, amount=amount, design=design, message=message)


def paid(db: Session, payment: Payment) -> None:
    db.execute(update(GiftCard).where(GiftCard.payment_id == payment.id, GiftCard.status == "unpaid").values(status="ready"))
    notify(db, payment.user_id, f"Your ₹{payment.amount:,} gift card is ready", "Share its code with someone you like.", "/gift-cards")


def redeem(db: Session, user: User, typed: str) -> int:
    """Move a card's money to this person's wallet. Returns the amount."""
    code = "".join(c for c in typed.upper() if c.isalnum())
    card = db.scalars(select(GiftCard).where(GiftCard.code == code, GiftCard.status != "unpaid")).first()
    if not card:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "We don't know that code. Please check it.")
    if user.wallet + card.amount > wallet.MAX_BALANCE:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"Your wallet can hold up to ₹{wallet.MAX_BALANCE:,}. Spend some first; the card stays valid.")
    won = db.execute(  # one UPDATE, so two people entering it together can't both get the money
        update(GiftCard)
        .where(GiftCard.id == card.id, GiftCard.status == "ready")
        .values(status="redeemed", redeemed_by=user.id, redeemed_at=datetime.now(timezone.utc))
        .execution_options(synchronize_session=False)
    )
    if won.rowcount != 1:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "This gift card has already been used")
    wallet.credit(db, user.id, card.amount, "Gift card")
    if card.buyer_id != user.id:
        notify(db, card.buyer_id, "Your gift card was used", f"The ₹{card.amount:,} is in their wallet.", "/gift-cards")
    db.commit()
    return card.amount
