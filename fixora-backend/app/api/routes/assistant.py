"""The Fixora assistant. Works before logging in too, for prices and general questions."""
from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.api.deps import get_db, get_user_or_none
from app.models.user import User
from app.schemas.assistant import AnswerOut, AskIn
from app.services import assistant

router = APIRouter(prefix="/assistant", tags=["assistant"])


@router.post("", response_model=AnswerOut)
def ask(body: AskIn, user: User | None = Depends(get_user_or_none), db: Session = Depends(get_db)):
    return assistant.respond(db, user, body)
