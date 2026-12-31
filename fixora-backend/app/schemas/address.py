from pydantic import Field

from app.schemas.booking import CamelModel, _text


class AddressIn(CamelModel):
    label: _text(1, 30) = "Home"
    line: _text(3, 160)
    area: _text(3, 100)
    pincode: str = Field(pattern=r"^[1-9][0-9]{5}$")


class AddressOut(CamelModel):
    id: int
    label: str
    line: str
    area: str
    pincode: str
    is_default: bool
