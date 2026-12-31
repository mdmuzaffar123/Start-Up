"""Continue with Google or Apple.

1. The app asks to start. It gets a page to open and a secret `key` it keeps to itself.
2. The person logs in on that page, and is sent back to the app with a short-lived `code`.
3. The app swaps `code` + `key` for a login token.

Both are needed: another app that catches the way back has no key, and someone who sends
their own login page to a victim never gets the code.

Without Google keys, a development server uses its own pretend login page. Apple only has the
pretend page: the real one needs Apple's paid developer account.
"""
import hashlib
import logging
import secrets
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode

import httpx
import jwt
from fastapi import HTTPException, status

from app.core.config import settings

log = logging.getLogger("fixora.social")

START_MINUTES = 15
FINISH_MINUTES = 3
EXPIRED = "That login page has expired. Please try again."


def _bad(message: str) -> HTTPException:
    return HTTPException(status.HTTP_400_BAD_REQUEST, message)


def _sign(kind: str, minutes: int, **values) -> str:
    # `aud` keeps these from ever being accepted as login tokens.
    return jwt.encode({**values, "aud": kind, "exp": datetime.now(timezone.utc) + timedelta(minutes=minutes)}, settings.JWT_SECRET, "HS256")


def _open(kind: str, token: str) -> dict:
    try:
        return jwt.decode(token, settings.JWT_SECRET, ["HS256"], audience=kind)
    except jwt.PyJWTError:
        raise _bad(EXPIRED)


def _hash(key: str) -> str:
    return hashlib.sha256(key.encode()).hexdigest()


def is_on(provider: str) -> bool:
    return settings.ENV == "dev" or (provider == "google" and bool(settings.GOOGLE_CLIENT_ID))


def _is_our_app(back: str) -> bool:
    """Only ever send people back to the app, not to an address someone put in a link."""
    ours = ["fixora://"]
    if settings.ENV == "dev":  # Expo Go and the web preview
        ours += ["exp://", "http://localhost:"]
    return back.startswith(tuple(ours))


def start(provider: str, back: str, base_url: str) -> tuple[str, str]:
    """Returns the page to open and the app's key."""
    if not is_on(provider):
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, "That way of logging in isn't available yet")
    if not _is_our_app(back):
        raise _bad("Unknown app")
    key = secrets.token_urlsafe(24)
    state = _sign("social-state", START_MINUTES, provider=provider, back=back, key=_hash(key))
    if provider == "google" and settings.GOOGLE_CLIENT_ID:
        query = {
            "client_id": settings.GOOGLE_CLIENT_ID, "redirect_uri": f"{base_url}/auth/google/callback",
            "response_type": "code", "scope": "openid email profile", "prompt": "select_account", "state": state,
        }
        return f"https://accounts.google.com/o/oauth2/v2/auth?{urlencode(query)}", key
    return f"{base_url}/auth/social/test?{urlencode({'state': state})}", key


def open_state(state: str) -> dict:
    return _open("social-state", state)


def way_back(state: dict, **values) -> str:
    return state["back"] + ("&" if "?" in state["back"] else "?") + urlencode(values)


def approve(state: dict, email: str, name: str) -> str:
    """The person logged in: where to send them next."""
    code = _sign("social-code", FINISH_MINUTES, email=email.strip().lower(), name=name.strip()[:80], key=state["key"])
    return way_back(state, code=code)


def google_person(code: str, base_url: str) -> tuple[str, str]:
    """Swap Google's code for the person's email and name. Raises if anything is off."""
    try:
        r = httpx.post("https://oauth2.googleapis.com/token", timeout=15, data={
            "code": code, "client_id": settings.GOOGLE_CLIENT_ID, "client_secret": settings.GOOGLE_CLIENT_SECRET,
            "redirect_uri": f"{base_url}/auth/google/callback", "grant_type": "authorization_code",
        })
        r.raise_for_status()
        # Straight from Google over HTTPS, so its signature needs no separate check.
        person = jwt.decode(r.json()["id_token"], options={"verify_signature": False})
    except (httpx.HTTPError, ValueError, KeyError, jwt.PyJWTError) as e:
        log.error("Google login: %r", e)
        raise _bad("Google login didn't work. Please try again.")
    if person.get("aud") != settings.GOOGLE_CLIENT_ID or person.get("email_verified") is not True or not person.get("email"):
        raise _bad("Google hasn't confirmed that email address")
    return person["email"], person.get("name", "")


def finish(code: str, key: str) -> tuple[str, str]:
    """Returns the person's email and name."""
    done = _open("social-code", code)
    if not secrets.compare_digest(done["key"], _hash(key)):
        raise _bad(EXPIRED)
    return done["email"], done["name"]
