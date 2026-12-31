"""Login codes by email, through Brevo's web API.

Not plain SMTP: free servers on Render can't use it.
"""
import logging

import httpx

from app.core.config import settings

log = logging.getLogger("fixora.email")


def send_code(to: str, code: str) -> str:
    """Returns "" if Brevo took the email, or why it didn't."""
    minutes = settings.OTP_EXPIRE_MINUTES
    try:
        r = httpx.post(
            "https://api.brevo.com/v3/smtp/email",
            headers={"api-key": settings.BREVO_API_KEY},
            json={
                "sender": {"name": "Fixora", "email": settings.EMAIL_FROM},
                "to": [{"email": to}],
                "subject": f"{code} is your Fixora code",
                "textContent": f"Your Fixora login code is {code}. It works for {minutes} minutes.\n\n"
                               "Never share it with anyone. If you didn't ask for it, you can ignore this email.",
            },
            timeout=15,
        )
    except httpx.HTTPError as e:
        problem = f"couldn't reach Brevo ({type(e).__name__})"
    else:
        problem = "" if r.status_code < 400 else f"{r.status_code}: {r.text[:300]}"
    if problem:
        log.error("Email refused: %s", problem)
    return problem
