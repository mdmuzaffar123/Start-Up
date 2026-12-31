"""What a professional can change about themselves. New ones can fill this in while they wait for approval."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.api.routes.partner import get_partner
from app.models.partner import Helper, Partner, PartnerBank
from app.schemas.partner import BankIn, HelperIn, LessonIn, PartnerChangeIn, PartnerOut
from app.services.notify import notify
from app.services.partners import profile

router = APIRouter(prefix="/partner", tags=["partner"])

MAX_HELPERS = 5


@router.patch("/me", response_model=PartnerOut)
def change(body: PartnerChangeIn, partner: Partner = Depends(get_partner), db: Session = Depends(get_db)):
    """Name, ID and skills were checked by our team, so only they can change those."""
    for field, value in body.model_dump(exclude_none=True).items():
        setattr(partner, field, value)
    db.commit()
    return profile(db, partner)


@router.post("/bank", response_model=PartnerOut)
def save_bank(body: BankIn, partner: Partner = Depends(get_partner), db: Session = Depends(get_db)):
    old = db.get(PartnerBank, partner.user_id)
    kept = {f: getattr(old, f, "") for f in ("account_number", "pan")}
    if body.account_number is None and not kept["account_number"]:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Please enter your account number")
    db.merge(PartnerBank(partner_id=partner.user_id, **kept | body.model_dump(exclude_none=True)))
    if old:  # so nobody can quietly send a worker's money elsewhere
        notify(db, partner.user_id, "Your bank details were changed", "If this wasn't you, tell us at once.", "/support?for=professionals")
    db.commit()
    return profile(db, partner)


@router.post("/training", response_model=PartnerOut)
def finish_lesson(body: LessonIn, partner: Partner = Depends(get_partner), db: Session = Depends(get_db)):
    partner.training_done = sorted({*partner.training_done, body.lesson})
    db.commit()
    return profile(db, partner)


@router.post("/helpers", response_model=PartnerOut, status_code=status.HTTP_201_CREATED)
def add_helper(body: HelperIn, partner: Partner = Depends(get_partner), db: Session = Depends(get_db)):
    mine = select(func.count()).select_from(Helper).where(Helper.partner_id == partner.user_id)
    if db.scalar(mine) >= MAX_HELPERS:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"You can have up to {MAX_HELPERS} helpers")
    if body.phone == partner.phone or db.scalar(mine.where(Helper.phone == body.phone)):
        raise HTTPException(status.HTTP_409_CONFLICT, "This number is already in your team")
    db.add(Helper(partner_id=partner.user_id, name=body.name, phone=body.phone))
    db.commit()
    return profile(db, partner)


@router.delete("/helpers/{helper_id}", response_model=PartnerOut)
def remove_helper(helper_id: int, partner: Partner = Depends(get_partner), db: Session = Depends(get_db)):
    helper = db.get(Helper, helper_id)
    if not helper or helper.partner_id != partner.user_id:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Helper not found")
    db.delete(helper)
    db.commit()
    return profile(db, partner)
