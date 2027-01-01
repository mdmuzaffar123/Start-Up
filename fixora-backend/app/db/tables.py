"""Importing this registers every table. Add new model modules here.

Not in app/models/__init__.py: test discovery imports packages before the tests
have chosen their temporary database, and this opens whichever one is configured.
"""
from app.models import address, admin, booking, catalog, coupon, gift, home, message, partner, payment, photo, rules, user  # noqa: F401
