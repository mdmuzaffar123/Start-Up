"""Which services customers can book."""
from sqlalchemy import ColumnElement, and_, select

from app.models.catalog import Category, Service


def on_offer() -> ColumnElement[bool]:
    """A condition for queries: neither the service nor its category is hidden."""
    return and_(Service.hidden.is_(False), Service.category_slug.in_(select(Category.slug).where(Category.hidden.is_(False))))
