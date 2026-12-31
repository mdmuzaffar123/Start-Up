"""A record of what admins change. Saved with the change itself, so neither happens without the other."""
from sqlalchemy.orm import Session

from app.models.admin import AdminLog
from app.models.user import User


def record(db: Session, admin: User, action: str, link: str = "") -> None:
    db.add(AdminLog(admin_id=admin.id, action=action[:300], link=link))
