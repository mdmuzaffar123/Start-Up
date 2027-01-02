from typing import Annotated, Literal

from pydantic import Field

from app.schemas.booking import CamelModel, UtcTime, _text

Area = Literal["money", "bookings", "customers", "workers", "app", "support"]  # AREAS in app/api/access.py


class Me(CamelModel):
    name: str
    phone: str  # or the email, for an owner who logs in with that
    areas: list[str]  # with "owner" for an owner


class StaffIn(CamelModel):
    name: _text(2, 80)
    areas: list[Area] = Field(min_length=1)


class NewStaffIn(StaffIn):
    phone: Annotated[str, Field(pattern=r"^\+91[6-9]\d{9}$")]


class StaffOut(CamelModel):
    id: int
    name: str
    phone: str
    areas: list[str]
    off: bool
    created_at: UtcTime
    user_id: int | None  # once they have logged in
    changes: int
    last_change: UtcTime | None


class OwnerOut(CamelModel):
    name: str
    contact: str  # phone number or email


class TeamOut(CamelModel):
    owners: list[OwnerOut]
    staff: list[StaffOut]
