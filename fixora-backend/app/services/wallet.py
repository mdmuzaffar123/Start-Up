"""The Fixora wallet: money that can only be spent on Fixora. The caller commits."""
from fastapi import HTTPException, status
from sqlalchemy import select, update
from sqlalchemy.orm import Session

from app.models.payment import WalletEntry
from app.models.user import User
from app.services.notify import notify
from app.services.pricing import rules

REFERRAL = "Referral reward"
MAX_BALANCE = 10_000


def credit(db: Session, user_id: int, amount: int, label: str) -> None:
    _move(db, user_id, amount, label)


def debit(db: Session, user_id: int, amount: int, label: str) -> None:
    if not _move(db, user_id, -amount, label):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "There isn't enough money in your wallet")


def _move(db: Session, user_id: int, amount: int, label: str) -> bool:
    """One UPDATE that checks the balance itself, so two payments at once can't overspend."""
    done = db.execute(
        update(User)
        .where(User.id == user_id, User.wallet + amount >= 0)
        .values(wallet=User.wallet + amount)
        .execution_options(synchronize_session=False)
    )
    if done.rowcount == 1:
        db.add(WalletEntry(user_id=user_id, amount=amount, label=label))
    return done.rowcount == 1


def reward_referral(db: Session, customer_id: int) -> None:
    """After a referred customer's first finished job, thank both people. Once only."""
    first = db.execute(
        update(User)
        .where(User.id == customer_id, User.referred_by.is_not(None), User.referral_rewarded.is_(False))
        .values(referral_rewarded=True)
        .execution_options(synchronize_session=False)
    )
    if first.rowcount != 1:
        return
    friend_id = db.scalar(select(User.referred_by).where(User.id == customer_id))
    reward = rules(db).referral_reward
    for user_id in (customer_id, friend_id):
        credit(db, user_id, reward, REFERRAL)
        notify(db, user_id, f"₹{reward} referral reward", "It's in your Fixora wallet.", "/wallet")
