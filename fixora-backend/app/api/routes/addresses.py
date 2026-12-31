"""The logged-in customer's saved addresses."""
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy import func, select, update
from sqlalchemy.orm import Session

from app.api.deps import get_current_user, get_db
from app.models.address import Address
from app.models.user import User
from app.schemas.address import AddressIn, AddressOut

router = APIRouter(prefix="/addresses", tags=["addresses"])

MAX_ADDRESSES = 10


def own_address(db: Session, user: User, address_id: int) -> Address:
    address = db.scalars(select(Address).where(Address.id == address_id, Address.user_id == user.id)).first()
    if not address:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Address not found")
    return address


def _make_default(db: Session, address: Address) -> None:
    db.execute(update(Address).where(Address.user_id == address.user_id).values(is_default=False))
    address.is_default = True


@router.get("", response_model=list[AddressOut])
def list_addresses(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return db.scalars(select(Address).where(Address.user_id == user.id).order_by(Address.id.desc())).all()


@router.post("", response_model=AddressOut, status_code=status.HTTP_201_CREATED)
def add_address(body: AddressIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """The new address becomes the default."""
    if db.scalar(select(func.count()).where(Address.user_id == user.id)) >= MAX_ADDRESSES:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, f"You can save up to {MAX_ADDRESSES} addresses. Remove one first.")
    address = Address(user_id=user.id, **body.model_dump())
    db.add(address)
    db.flush()
    _make_default(db, address)
    db.commit()
    return address


@router.post("/{address_id}/default", response_model=AddressOut)
def choose_address(address_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    address = own_address(db, user, address_id)
    _make_default(db, address)
    db.commit()
    return address


@router.delete("/{address_id}", status_code=status.HTTP_204_NO_CONTENT)
def delete_address(address_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    """Past bookings keep their own copy of the address."""
    address = own_address(db, user, address_id)
    was_default = address.is_default
    db.delete(address)
    db.flush()
    if was_default:
        newest = db.scalars(select(Address).where(Address.user_id == user.id).order_by(Address.id.desc())).first()
        if newest:
            newest.is_default = True
    db.commit()
