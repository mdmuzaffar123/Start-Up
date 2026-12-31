"""Photos: anyone can see them, only admins can add them."""
import hashlib

from fastapi import APIRouter, Depends, HTTPException, Request, Response, status
from sqlalchemy.orm import Session

from app.api.deps import get_db
from app.api.routes.admin import require_admin
from app.models.photo import Photo

router = APIRouter(tags=["photos"])

MAX_BYTES = 1_000_000


def photo_path(id: str) -> str:
    return f"/photos/{id}.jpg"


@router.get("/photos/{id}.jpg", response_class=Response)
def get_photo(id: str, db: Session = Depends(get_db)):
    photo = db.get(Photo, id)
    if not photo:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "Photo not found")
    # A changed photo has a new address, so phones can keep this one for good.
    return Response(photo.data, media_type="image/jpeg", headers={"Cache-Control": "public, max-age=31536000, immutable", "X-Content-Type-Options": "nosniff"})


async def _jpeg(request: Request) -> bytes:
    """The body, read no further than the limit."""
    data = bytearray()
    async for part in request.stream():
        data += part
        if len(data) > MAX_BYTES:
            raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE, "This photo is too big. Please choose a smaller one.")
    if not (data.startswith(b"\xff\xd8\xff") and data.endswith(b"\xff\xd9")):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "This isn't a photo we can use. Please choose a JPG.")
    return bytes(data)


@router.post("/admin/api/photos", dependencies=[Depends(require_admin)])
def add_photo(data: bytes = Depends(_jpeg), db: Session = Depends(get_db)) -> dict[str, str]:
    id = hashlib.sha256(data).hexdigest()[:32]
    if not db.get(Photo, id):
        db.add(Photo(id=id, data=data))
        db.commit()
    return {"path": photo_path(id)}
