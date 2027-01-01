"""Reports on the admin website."""
from datetime import date
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.api.access import AREAS, allow, my_areas
from app.api.deps import get_db
from app.api.routes.crm import chosen_dates
from app.schemas.report import ReportOut
from app.services.reports import REPORTS, TooMuch

router = APIRouter(prefix="/admin/api/reports", tags=["admin"], dependencies=[Depends(allow("money"))])


@router.get("/{name}", response_model=ReportOut)
def report(
    name: str, by: Literal["day", "week", "month"] = "day", dates: tuple[date, date] = Depends(chosen_dates), mine: set[str] = Depends(my_areas), db: Session = Depends(get_db)
):
    if name not in REPORTS:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Report not found")
    needs, make = REPORTS[name]
    if needs and needs not in mine:
        raise HTTPException(status.HTTP_403_FORBIDDEN, f"This report also needs “{AREAS[needs]}”. Ask the owner to add it.")
    try:
        return make(db, *dates, by)
    except TooMuch:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "That is too much for one report. Please choose fewer days.")
