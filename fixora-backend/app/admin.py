"""Review workers from the command line, until there is an admin panel.

    python -m app.admin list
    python -m app.admin approve +919876543210
    python -m app.admin reject  +919876543210

Only approve someone after checking their ID in person or on a call.
"""
import sys

from sqlalchemy import select

from app.core.database import SessionLocal
from app.main import prepare_database
from app.models.partner import Partner


def main(args: list[str]) -> int:
    prepare_database()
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
            partner.status = "approved" if args[0] == "approve" else "rejected"
            db.commit()
            print(f"{partner.name} is now {partner.status}")
            return 0
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
