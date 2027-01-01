"""One shape for every report, so the website can draw and download any of them the same way."""
from datetime import date as date_
from typing import Literal

from app.schemas.booking import CamelModel
from app.schemas.crm import Bucket

Cell = str | int | float | date_ | None


class Column(CamelModel):
    label: str
    kind: Literal["text", "day", "money", "number", "percent", "rating"] = "text"


class Table(CamelModel):
    title: str
    note: str = ""
    columns: list[Column]
    rows: list[list[Cell]]
    total: list[Cell] | None = None


class ReportOut(CamelModel):
    tables: list[Table]
    by: str | None = None  # for the chart: day | week | month
    buckets: list[Bucket] = []
