"""Catalog response shapes — JSON keys match the app's TypeScript types."""
from pydantic import BaseModel, ConfigDict, Field


class CategoryOut(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    slug: str
    label: str
    icon: str
    tint: str
    image: str | None = None
    hidden: bool


class PackageOut(BaseModel):
    name: str
    desc: str
    price: int


class ServiceOut(BaseModel):
    model_config = ConfigDict(from_attributes=True, populate_by_name=True)

    id: str
    categorySlug: str = Field(validation_alias="category_slug", serialization_alias="categorySlug")
    name: str
    meta: str
    price: int
    strike: int | None = None
    rating: float
    reviews: str
    icon: str
    tint: str
    durationLabel: str = Field(validation_alias="duration_label", serialization_alias="durationLabel")
    popular: bool
    included: list[str]
    packages: list[PackageOut]
    image: str | None = None
    hidden: bool
