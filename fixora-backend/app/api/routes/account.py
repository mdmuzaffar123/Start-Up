"""Wallet, gift cards, membership, referrals, notifications, support, settings and closing the account."""
import secrets

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.core.config import settings
from app.models.booking import Booking
from app.models.gift import GiftCard
from app.models.message import Notification, Ticket
from app.models.payment import WalletEntry
from app.models.user import User
from app.schemas.payment import (
    AccountOut, DeleteIn, GiftCardOut, NotificationOut, PlanOut, RedeemIn, RedeemOut, ReferralIn, ReferralOut, SettingsIn, TicketIn, TicketOut,
)
from app.services import closing, gifts, payments, wallet
from app.services.support import open_ticket

router = APIRouter(tags=["account"])

CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ"


def _bad(message: str) -> HTTPException:
    return HTTPException(status.HTTP_400_BAD_REQUEST, message)


def _referral_code(db: Session, user: User) -> str:
    """Made the first time it's needed."""
    while not user.referral_code:
        user.referral_code = "FIX" + "".join(secrets.choice(CODE_ALPHABET) for _ in range(5))
        try:
            db.commit()
        except IntegrityError:  # someone has that code already
            db.rollback()
    return user.referral_code


def _has_finished_booking(db: Session, user: User) -> bool:
    return db.scalars(select(Booking.id).where(Booking.user_id == user.id, Booking.status == "completed")).first() is not None


def _account(db: Session, user: User) -> AccountOut:
    code = _referral_code(db, user)
    friends = select(func.count()).select_from(User).where(User.referred_by == user.id)
    rewarded = db.scalar(friends.where(User.referral_rewarded)) + (1 if user.referral_rewarded else 0)
    entries = select(WalletEntry).where(WalletEntry.user_id == user.id).order_by(WalletEntry.id.desc()).limit(50)
    rating, ratings = db.execute(
        select(func.avg(Booking.customer_rating), func.count(Booking.customer_rating)).where(Booking.user_id == user.id)
    ).one()
    return AccountOut(
        wallet=user.wallet,
        entries=db.scalars(entries).all(),
        plus_until=user.plus_until if user.is_plus else None,
        plus_plans=[PlanOut(id=k, days=days, price=price) for k, (days, price) in payments.PLUS_PLANS.items()],
        referral=ReferralOut(
            code=code,
            reward=wallet.REFERRAL_REWARD,
            joined=db.scalar(friends),
            earned=rewarded * wallet.REFERRAL_REWARD,
            can_enter_code=user.referred_by is None and not _has_finished_booking(db, user),
        ),
        unread=db.scalar(select(func.count()).select_from(Notification).where(Notification.user_id == user.id, Notification.read.is_(False))),
        online_payments=payments.provider() is not None,
        test_payments=payments.is_test_mode(),
        online_cashback=wallet.ONLINE_CASHBACK,
        gift_cards=payments.is_test_mode() or settings.GIFT_CARDS,
        offers_off=user.offers_off,
        customer_rating=round(float(rating), 1) if ratings else None,
        customer_ratings=ratings,
    )


@router.get("/account", response_model=AccountOut)
def account(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return _account(db, user)


@router.post("/account/referral", response_model=AccountOut)
def enter_referral(body: ReferralIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Both people are rewarded when this user's first job is finished."""
    if user.referred_by is not None:
        raise _bad("You have already used a referral code")
    if _has_finished_booking(db, user):
        raise _bad("Referral codes are only for new customers")
    friend = db.scalars(select(User).where(User.referral_code == body.code.strip().upper())).first()
    if not friend:
        raise _bad("We don't know that code. Please check it.")
    if friend.id == user.id or friend.referred_by == user.id:
        raise _bad("You can't use that code")
    user.referred_by = friend.id
    db.commit()
    return _account(db, user)


@router.get("/notifications", response_model=list[NotificationOut])
def notifications(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.scalars(
        select(Notification).where(Notification.user_id == user.id).order_by(Notification.id.desc()).limit(50)
    ).all()


@router.post("/notifications/read", status_code=status.HTTP_204_NO_CONTENT)
def mark_read(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    db.execute(update(Notification).where(Notification.user_id == user.id, Notification.read.is_(False)).values(read=True))
    db.commit()


@router.get("/support", response_model=list[TicketOut])
def my_tickets(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.scalars(select(Ticket).where(Ticket.user_id == user.id).order_by(Ticket.id.desc()).limit(50)).all()


@router.post("/support", response_model=TicketOut, status_code=status.HTTP_201_CREATED)
def new_ticket(body: TicketIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return open_ticket(db, user, **body.model_dump())


@router.get("/gift-cards", response_model=list[GiftCardOut])
def my_gift_cards(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """The ones this person bought."""
    mine = select(GiftCard).where(GiftCard.buyer_id == user.id, GiftCard.status != "unpaid")
    return db.scalars(mine.order_by(GiftCard.id.desc()).limit(50)).all()


@router.post("/gift-cards/redeem", response_model=RedeemOut)
def redeem_gift_card(body: RedeemIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return RedeemOut(amount=gifts.redeem(db, user, body.code))


@router.patch("/account/settings", response_model=AccountOut)
def change_settings(body: SettingsIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    user.offers_off = sorted(set(body.offers_off))
    db.commit()
    return _account(db, user)


@router.get("/account/data")
def my_data(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Everything we hold about this person, for them to keep."""
    return closing.everything_about(db, user)


@router.post("/account/delete", status_code=status.HTTP_204_NO_CONTENT)
def delete_my_account(body: DeleteIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    closing.delete_account(db, user)
