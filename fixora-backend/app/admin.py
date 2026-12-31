"""Review workers from the command line, when the admin website can't be used.

    python -m app.admin list
    python -m app.admin approve +919876543210
    python -m app.admin reject  +919876543210

Uses the database in DATABASE_URL, which must already have been set up by the server.
Only approve someone after checking their ID in person or on a call.
"""
import sys

from fastapi import HTTPException
from sqlalchemy import select

from app.core.database import SessionLocal
from app.db import tables  # noqa: F401  (registers them)
from app.models.partner import Partner
from app.services.bookings import free_worker


def main(args: list[str]) -> int:
    with SessionLocal() as db:
        if args == ["list"]:
            for p in db.scalars(select(Partner).order_by(Partner.status, Partner.name)):
                print(f"{p.status:9} {p.phone:15} {p.name} | {', '.join(p.trades)} | {p.pincode} | Aadhaar ..{p.aadhaar_last4}")
            return 0
        if len(args) == 2 and args[0] in ("approve", "reject"):
            partner = db.scalars(select(Partner).where(Partner.phone == args[1])).first()
            if not partner:
                print(f"No worker registered with {args[1]}")
                return 1
            if args[0] == "reject":
                try:
                    free_worker(db, partner.user_id)
                except HTTPException as e:
                    print(e.detail)
                    return 1
            partner.status = "approved" if args[0] == "approve" else "rejected"
            db.commit()
            print(f"{partner.name} is now {partner.status}")
            return 0
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
