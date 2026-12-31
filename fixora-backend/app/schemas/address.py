from pydantic import Field, model_validator

from app.schemas.booking import CamelModel, _text


class AddressIn(CamelModel):
    label: _text(1, 30) = "Home"
    line: _text(3, 160)
    area: _text(3, 100)
    pincode: str = Field(pattern=r"^[1-9][0-9]{5}$")
    lat: float | None = Field(default=None, ge=-90, le=90)
    lng: float | None = Field(default=None, ge=-180, le=180)

    @model_validator(mode="after")
    def _both_or_neither(self):
        if (self.lat is None) != (self.lng is None):
            raise ValueError("lat and lng go together")
        return self


class AddressOut(CamelModel):
    id: int
    label: str
    line: str
    area: str
    pincode: str
    lat: float | None
    lng: float | None
    is_default: bool
