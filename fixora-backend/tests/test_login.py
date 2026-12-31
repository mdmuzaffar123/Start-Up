"""Login codes: development, demo accounts, Twilio and WhatsApp (both faked: nothing is sent)."""
import unittest
from datetime import timedelta
from unittest import mock

from tests.base import ApiTest

from sqlalchemy import select

from app.core.config import settings
from app.core.database import SessionLocal
from app.models.user import OtpCode
from app.services import otp
from app import whatsapp as setup

_numbers = (f"+9160000{n:05d}" for n in range(100_000))


class FakeTwilio:
    def __init__(self, code="482913", refuse=False):
        self.code, self.refuse, self.sent = code, refuse, []

    def __call__(self, url, data, auth, timeout):
        reply = mock.Mock(status_code=200, text="")
        if url.endswith("/Verifications"):
            self.sent.append(data["To"])
            reply.status_code = 400 if self.refuse else 201
        else:
            reply.json.return_value = {"status": "approved" if data["Code"] == self.code else "pending"}
        return reply


class FakeBoth(FakeTwilio):
    """Twilio and WhatsApp behind the same httpx.post."""

    def __init__(self, whatsapp_error=None, **kw):
        super().__init__(**kw)
        self.whatsapp_error, self.messages = whatsapp_error, []

    def __call__(self, url, data=None, auth=None, timeout=None, json=None, headers=None):
        if "graph.facebook.com" not in url:
            return super().__call__(url, data, auth, timeout)
        self.messages.append((url, headers, json))
        if isinstance(self.whatsapp_error, Exception):
            raise self.whatsapp_error
        reply = mock.Mock(status_code=400 if self.whatsapp_error else 200)
        reply.json.return_value = {"error": self.whatsapp_error} if self.whatsapp_error else {"messages": [{"id": "wamid.1"}]}
        return reply

    @property
    def code(self):
        """What the person reads on WhatsApp."""
        return self.messages[-1][2]["template"]["components"][0]["parameters"][0]["text"] if self.messages else self._code

    @code.setter
    def code(self, value):
        self._code = value


NOT_ALLOWED = {"code": 131030, "message": "Recipient phone number not in allowed list"}


class LoginTest(ApiTest):
    def setUp(self):
        self.phone = next(_numbers)

    def ask(self, phone=None, **more):
        return self.client.post("/auth/request-otp", json={"phone": phone or self.phone, **more})

    def verify(self, code, phone=None):
        return self.client.post("/auth/verify-otp", json={"phone": phone or self.phone, "code": code})

    def live(self, **changes):
        return mock.patch.multiple(settings, **{"ENV": "prod"} | changes)

    def twilio(self, fake, **changes):
        keys = dict(TWILIO_ACCOUNT_SID="AC", TWILIO_AUTH_TOKEN="t", TWILIO_VERIFY_SID="VA")
        self.enterContext(self.live(**(keys | changes)))
        self.enterContext(mock.patch.object(otp.httpx, "post", fake))
        return fake

    def whatsapp(self, fake, sms=False, **changes):
        keys = dict(WHATSAPP_TOKEN="EAA", WHATSAPP_PHONE_ID="1059")
        if sms:
            keys |= dict(TWILIO_ACCOUNT_SID="AC", TWILIO_AUTH_TOKEN="t", TWILIO_VERIFY_SID="VA")
        self.enterContext(self.live(**(keys | changes)))
        self.enterContext(mock.patch.object(otp.httpx, "post", fake))
        return fake

    def rewind(self, **ago):
        """Pretend this number's codes were sent earlier."""
        with SessionLocal() as db:
            for row in db.scalars(select(OtpCode).where(OtpCode.sent_to == self.phone)):
                row.created_at -= timedelta(**ago)
            db.commit()

    def test_development_shows_the_code_and_it_works_once(self):
        code = self.ask().json()["dev_code"]
        self.assertEqual(self.verify(code).status_code, 200)
        self.assertEqual(self.verify(code).status_code, 400)

    def test_only_the_newest_code_works(self):
        old, new = self.ask().json()["dev_code"], self.ask().json()["dev_code"]
        if old != new:
            self.assertEqual(self.verify(old).status_code, 400)
        self.assertEqual(self.verify(new).status_code, 200)

    def test_guessing_is_blocked(self):
        code = self.ask().json()["dev_code"]
        wrong = "000000" if code != "000000" else "111111"
        self.assertEqual([self.verify(wrong).status_code for _ in range(6)], [400] * 5 + [429])
        self.assertEqual(self.verify(code).status_code, 429)

    def test_only_indian_mobile_numbers(self):
        for bad in ["9876543210", "+14155550100", "+915876543210", "+91987654321", "+9198765432100"]:
            self.assertEqual(self.ask(bad).status_code, 422, bad)

    def test_live_server_without_sms_refuses(self):
        with self.live():
            r = self.ask()
        self.assertEqual(r.status_code, 503)
        self.assertNotIn("dev_code", r.json())

    def test_sms_login(self):
        fake = self.twilio(FakeTwilio())
        r = self.ask()
        self.assertEqual((r.status_code, r.json()["dev_code"]), (200, None))
        self.assertEqual(fake.sent, [self.phone])
        self.assertEqual(self.verify("000000").status_code, 400)
        self.assertEqual(self.verify("482913").status_code, 200)
        self.assertEqual(self.verify("482913").status_code, 400)

    def test_sms_limits(self):
        fake = self.twilio(FakeTwilio())
        self.assertEqual([self.ask().status_code for _ in range(2)], [200, 429])
        for _ in range(4):
            self.rewind(seconds=31)
            self.assertEqual(self.ask().status_code, 200)
        self.rewind(seconds=31)
        self.assertEqual(self.ask().status_code, 429)  # the hourly limit
        self.assertEqual(len(fake.sent), 5)

    def test_daily_limit_for_the_whole_app(self):
        fake = self.twilio(FakeTwilio(), SMS_DAILY_LIMIT=0)
        self.assertEqual(self.ask().status_code, 429)
        self.assertEqual(fake.sent, [])

    def test_refused_by_twilio(self):
        self.twilio(FakeTwilio(refuse=True))
        self.assertEqual(self.ask().status_code, 502)

    def test_demo_account_on_a_live_server(self):
        with self.live(DEMO_PHONES=self.phone, DEMO_CODE="246810"):
            r = self.ask()
            self.assertEqual((r.status_code, r.json()["dev_code"]), (200, None))
            self.assertEqual(self.verify("246811").status_code, 400)
            self.assertEqual(self.verify("246810").status_code, 200)
            self.assertEqual(self.ask(next(_numbers)).status_code, 503)  # nobody else

    def test_whatsapp_login(self):
        fake = self.whatsapp(FakeBoth())
        r = self.ask()
        self.assertEqual((r.status_code, r.json()["channel"], r.json()["dev_code"], r.json()["can_use_sms"]), (200, "whatsapp", None, False))
        url, headers, body = fake.messages[0]
        self.assertTrue(url.endswith("/1059/messages"))
        self.assertEqual((headers["Authorization"], body["to"]), ("Bearer EAA", self.phone[1:]))
        shown, button = body["template"]["components"]
        self.assertEqual(shown["parameters"], button["parameters"])
        self.assertRegex(fake.code, r"^\d{6}$")
        self.assertEqual(self.verify("000000" if fake.code != "000000" else "111111").status_code, 400)
        self.assertEqual(self.verify(fake.code).status_code, 200)
        self.assertEqual(self.verify(fake.code).status_code, 400)

    def test_whatsapp_falls_back_to_sms(self):
        for error in (NOT_ALLOWED, otp.httpx.ConnectError("down")):
            self.phone = next(_numbers)
            fake = self.whatsapp(FakeBoth(whatsapp_error=error, code="482913"), sms=True)
            self.assertEqual(self.ask().json()["channel"], "sms")
            self.assertEqual(fake.sent, [self.phone])
            unsent = fake.code
            fake.messages.clear()  # from here the fake checks Twilio's code
            if unsent != "482913":
                self.assertEqual(self.verify(unsent).status_code, 400)
            self.assertEqual(self.verify("482913").status_code, 200)

    def test_asking_for_sms_instead(self):
        fake = self.whatsapp(FakeBoth(code="482913"), sms=True)
        self.assertTrue(self.ask().json()["can_use_sms"])
        self.assertEqual(self.ask(use_sms=True).status_code, 429)  # not straight away
        self.rewind(seconds=31)
        r = self.ask(use_sms=True).json()
        self.assertEqual((r["channel"], r["can_use_sms"], len(fake.messages), fake.sent), ("sms", False, 1, [self.phone]))

    def test_whatsapp_refused_without_sms(self):
        self.whatsapp(FakeBoth(whatsapp_error=NOT_ALLOWED))
        r = self.ask()
        self.assertEqual(r.status_code, 502)
        self.assertNotIn("dev_code", r.json())
        self.whatsapp(FakeBoth(whatsapp_error=NOT_ALLOWED), ENV="dev")
        self.phone = next(_numbers)
        r = self.ask().json()  # development shows it instead, so you aren't locked out while setting up
        self.assertEqual((r["channel"], self.verify(r["dev_code"]).status_code), ("screen", 200))

    def test_whatsapp_counts_towards_the_daily_limit(self):
        fake = self.whatsapp(FakeBoth(), SMS_DAILY_LIMIT=0)
        self.assertEqual((self.ask().status_code, fake.messages), (429, []))

    def test_demo_number_gets_no_whatsapp_and_looks_the_same(self):
        fake = self.whatsapp(FakeBoth(), DEMO_PHONES=self.phone, DEMO_CODE="246810")
        demo, other = self.ask().json(), self.ask(next(_numbers)).json()
        self.assertEqual((demo, len(fake.messages)), (other, 1))
        self.assertEqual(self.verify("246810").status_code, 200)

    def test_setup_commands(self):
        fake = self.whatsapp(FakeBoth())
        with mock.patch("builtins.print") as out:
            self.assertEqual([setup.main(a) for a in (["create", "777"], ["test", self.phone], ["test", "98765"], ["create", "x"], [])], [0, 0, 1, 1, 2])
            self.assertTrue(fake.messages[0][0].endswith("/777/message_templates"))
            self.assertEqual(fake.messages[0][2]["name"], fake.messages[1][2]["template"]["name"])
            fake.whatsapp_error = NOT_ALLOWED
            self.assertEqual(setup.main(["test", self.phone]), 1)
        self.assertIn("not in allowed list", str(out.call_args))


if __name__ == "__main__":
    unittest.main()
