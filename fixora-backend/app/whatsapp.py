"""Set up WhatsApp login codes, once WHATSAPP_TOKEN and WHATSAPP_PHONE_ID are in .env.

    python -m app.whatsapp create <WhatsApp Business Account ID>
    python -m app.whatsapp test +919876543210

"create" makes the login message on Meta's side. "test" sends the made-up code 123456.
"""
import re
import sys

from app.core.config import settings
from app.services import whatsapp


def main(args: list[str]) -> int:
    if len(args) != 2 or args[0] not in ("create", "test"):
        print(__doc__)
        return 2
    if not settings.WHATSAPP_TOKEN:
        print("Put WHATSAPP_TOKEN and WHATSAPP_PHONE_ID in .env first.")
        return 1
    if args[0] == "create":
        if not args[1].isdigit():
            print("The account ID is only digits. It is on the API Setup page.")
            return 1
        reply, problem = whatsapp.create_template(args[1])
        print(f"Meta said no. {problem}" if problem else f"Created. Status: {reply.get('status', 'unknown')}. It can be used once it is APPROVED.")
    else:
        if not re.fullmatch(r"\+91[6-9]\d{9}", args[1]):
            print("Write the number like +919876543210")
            return 1
        problem = whatsapp.send_code(args[1], "123456")
        print(f"Meta said no. {problem}" if problem else "Meta accepted it. If nothing arrives in a minute, check that the number uses WhatsApp.")
    return 1 if problem else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
