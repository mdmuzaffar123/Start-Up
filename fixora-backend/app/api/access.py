"""Who may do what on the admin website.

Owners are the numbers in ADMIN_PHONES and the addresses in ADMIN_EMAILS, and may do everything. They add
staff on the Staff page and choose which areas each person may open. Staff log in with their phone, like in the app.
Every /admin/api route names its area; tests/test_staff.py fails for one that forgets.
"""
from collections.abc import Callable
from functools import cache

from fastapi import Depends, HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.core.config import settings
from app.models.admin import Staff
from app.models.user import User

AREAS = {
    "money": "Income and reports",
    "bookings": "Bookings",
    "customers": "Customers",
    "workers": "Workers",
    "app": "Services, offers and the app's home page",
    "support": "Support",
}
OWNER = "owner"


def areas_of(db: Session, user: User) -> set[str] | None:
    """What this person may open, or None if they aren't an admin at all."""
    if user.phone in settings.demo_phones:  # many people know the demo code
        return None
    # login_email was proved with a code. `email` is only what they typed in their profile.
    if user.phone in settings.admin_phones or user.login_email in settings.admin_emails:
        return {OWNER, *AREAS}
    if not user.phone:
        return None
    person = db.scalars(select(Staff).where(Staff.phone == user.phone, Staff.off.is_(False))).first()
    return set(person.areas) if person else None


def my_areas(user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> set[str]:
    areas = areas_of(db, user)
    if areas is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This login isn't an admin")
    return areas


@cache
def allow(*areas: str) -> Callable[..., User]:
    """Lets in someone with any of these areas, and gives the route who they are."""

    def check(user: User = Depends(get_current_user), mine: set[str] = Depends(my_areas)) -> User:
        if mine.isdisjoint(areas):
            raise HTTPException(status.HTTP_403_FORBIDDEN, "Your login doesn't include this. Ask the owner to add it.")
        return user

    return check


def sees_money(mine: set[str] = Depends(my_areas)) -> bool:
    return "money" in mine
