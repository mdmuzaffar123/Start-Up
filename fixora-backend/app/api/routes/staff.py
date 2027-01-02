"""Who else may use the admin website. Only the owner decides."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, or_, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.api.access import AREAS, OWNER, allow, my_areas
from app.api.deps import get_current_user, get_db
from app.core.config import settings
from app.models.admin import AdminLog, Staff
from app.models.user import User
from app.schemas.staff import Me, NewStaffIn, OwnerOut, StaffIn, StaffOut, TeamOut
from app.services.audit import record

me_router = APIRouter(prefix="/admin/api/me", tags=["admin"])
router = APIRouter(prefix="/admin/api/staff", tags=["admin"])


@me_router.get("", response_model=Me)
def me(user: User = Depends(get_current_user), areas: set[str] = Depends(my_areas), db: Session = Depends(get_db)):
    name = db.scalar(select(Staff.name).where(Staff.phone == user.phone)) if OWNER not in areas else user.name
    return Me(name=name or "", phone=user.phone or user.login_email, areas=sorted(areas))


@router.get("", response_model=TeamOut, dependencies=[Depends(allow(OWNER))])
def team(db: Session = Depends(get_db)):
    changes = select(AdminLog.admin_id, func.count().label("n"), func.max(AdminLog.created_at).label("last")).group_by(AdminLog.admin_id).subquery()
    rows = db.execute(
        select(Staff, User.id, func.coalesce(changes.c.n, 0), changes.c.last).outerjoin(User, User.phone == Staff.phone)
        .outerjoin(changes, changes.c.admin_id == User.id).order_by(Staff.off, Staff.name)
    )
    owners = settings.admin_phones | settings.admin_emails
    people = db.scalars(select(User).where(or_(User.phone.in_(owners), User.login_email.in_(owners))))
    names = {contact: u.name for u in people for contact in (u.phone, u.login_email)}
    return TeamOut(
        owners=[OwnerOut(name=names.get(c, ""), contact=c) for c in sorted(owners)],
        staff=[
            StaffOut(id=s.id, name=s.name, phone=s.phone, areas=s.areas, off=s.off, created_at=s.created_at, user_id=user_id, changes=n, last_change=last)
            for s, user_id, n, last in rows
        ],
    )


def _what(areas: list[str]) -> str:
    return ", ".join(AREAS[a] for a in areas)


@router.post("", status_code=status.HTTP_201_CREATED)
def add(body: NewStaffIn, admin: User = Depends(allow(OWNER)), db: Session = Depends(get_db)) -> dict[str, int]:
    if body.phone in settings.admin_phones:
        raise HTTPException(status.HTTP_409_CONFLICT, "This number is an owner and can already do everything")
    if body.phone in settings.demo_phones:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "This is a number for showing the app, and many people know its code")
    person = Staff(phone=body.phone, name=body.name, areas=_tidy(body))
    db.add(person)
    record(db, admin, f"Gave {person.name} a login for: {_what(person.areas)}", "/staff")
    try:
        db.commit()
    except IntegrityError:
        db.rollback()
        raise HTTPException(status.HTTP_409_CONFLICT, "This number already has a login. Look for it in the list.")
    return {"id": person.id}


def _tidy(body: StaffIn) -> list[str]:
    return [a for a in AREAS if a in body.areas]


def _find(db: Session, id: int) -> Staff:
    if not (person := db.get(Staff, id)):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
    return person


@router.post("/{id}", status_code=status.HTTP_204_NO_CONTENT)
def edit(id: int, body: StaffIn, admin: User = Depends(allow(OWNER)), db: Session = Depends(get_db)):
    """Works at once: every request is checked."""
    person, areas = _find(db, id), _tidy(body)
    if person.areas != areas:
        record(db, admin, f"Changed what {body.name} may open to: {_what(areas)}", f"/staff/{id}")
    elif person.name != body.name:
        record(db, admin, f"Renamed the login of {person.name} to {body.name}", f"/staff/{id}")
    person.name, person.areas = body.name, areas
    db.commit()


@router.post("/{id}/{action}", status_code=status.HTTP_204_NO_CONTENT)
def switch(id: int, action: str, admin: User = Depends(allow(OWNER)), db: Session = Depends(get_db)):
    if action not in ("off", "on"):
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Not found")
    person = _find(db, id)
    if person.off != (action == "off"):
        person.off = action == "off"
        record(db, admin, f"Turned {person.name}'s login {action}", f"/staff/{id}")
        db.commit()
