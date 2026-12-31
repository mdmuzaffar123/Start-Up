"""Login codes over WhatsApp, sent straight through Meta's Cloud API."""
import logging

import httpx

from app.core.config import settings

log = logging.getLogger("fixora.whatsapp")

API = "https://graph.facebook.com/v27.0"


def call(path: str, body: dict) -> tuple[dict | None, str]:
    """Returns (reply, "") or (None, why it failed)."""
    try:
        r = httpx.post(f"{API}/{path}", json=body, headers={"Authorization": f"Bearer {settings.WHATSAPP_TOKEN}"}, timeout=15)
        reply = r.json()
    except (httpx.HTTPError, ValueError) as e:
        return None, f"couldn't reach WhatsApp ({type(e).__name__})"
    if r.status_code >= 400:
        error = reply.get("error", {})
        return None, f"{error.get('code', r.status_code)}: {error.get('message', 'no reason given')}"
    return reply, ""


def send_code(phone: str, code: str) -> str:
    """Returns "" if WhatsApp took the message, or why it didn't.

    A number without WhatsApp can be reported later instead of here, so people need another way to get a code.
    """
    text = [{"type": "text", "text": code}]
    _, problem = call(f"{settings.WHATSAPP_PHONE_ID}/messages", {
        "messaging_product": "whatsapp",
        "recipient_type": "individual",
        "to": phone.removeprefix("+"),
        "type": "template",
        "template": {
            "name": settings.WHATSAPP_TEMPLATE,
            "language": {"code": "en_US"},
            # Meta wants the code twice: once to read, once for the "Copy code" button.
            "components": [
                {"type": "body", "parameters": text},
                {"type": "button", "sub_type": "url", "index": "0", "parameters": text},
            ],
        },
    })
    if problem:
        log.error("WhatsApp refused to send: %s", problem)
    return problem


def create_template(account_id: str) -> tuple[dict | None, str]:
    """Meta writes the text of login messages itself. We only choose the options."""
    return call(f"{account_id}/message_templates", {
        "name": settings.WHATSAPP_TEMPLATE,
        "language": "en_US",
        "category": "authentication",
        "components": [
            {"type": "body", "add_security_recommendation": True},
            {"type": "footer", "code_expiration_minutes": settings.OTP_EXPIRE_MINUTES},
            {"type": "buttons", "buttons": [{"type": "otp", "otp_type": "copy_code", "text": "Copy code"}]},
        ],
    })
