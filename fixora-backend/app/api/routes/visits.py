"""Counting how many people open the app."""
from datetime import datetime

from fastapi import APIRouter, Depends, status
from pydantic import Field
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_user_or_none
from app.models.admin import Visit
from app.models.user import User
from app.schemas.booking import CamelModel
from app.services.slots import IST

router = APIRouter(tags=["visits"])

MAX_PER_DAY = 50_000  # anyone can call this, so a flood mustn't fill the database


class VisitIn(CamelModel):
    visitor: str = Field(pattern=r"^[0-9a-f-]{32,36}$")


@router.post("/visits", status_code=status.HTTP_204_NO_CONTENT)
def visit(body: VisitIn, user: User | None = Depends(get_user_or_none), db: Session = Depends(get_db)):
    """The app sends this when it opens. A phone counts once a day, however often it's opened."""
    today = datetime.now(IST).date()
    seen = db.get(Visit, (today, body.visitor))
    if seen:
        if user and seen.user_id != user.id:
            seen.user_id = user.id
            db.commit()
        return
    if db.scalar(select(func.count()).select_from(Visit).where(Visit.day == today)) >= MAX_PER_DAY:
        return
    db.add(Visit(day=today, visitor=body.visitor, user_id=user.id if user else None))
    try:
        db.commit()
    except IntegrityError:  # sent twice at once
        db.rollback()
