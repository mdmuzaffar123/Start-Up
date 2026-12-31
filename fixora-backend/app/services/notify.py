"""In-app notifications. Saved with the change they describe, so neither happens without the other."""
from sqlalchemy.orm import Session

from app.models.message import Notification


def notify(db: Session, user_id: int, title: str, body: str, link: str = "") -> None:
    db.add(Notification(user_id=user_id, title=title, body=body, link=link))
