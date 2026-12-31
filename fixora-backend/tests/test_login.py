"""Login codes: development, demo accounts and Twilio (faked: no SMS is sent)."""
import unittest
from datetime import timedelta
from unittest import mock

from tests.base import ApiTest

from sqlalchemy import select

from app.core.config import settings
from app.core.database import SessionLocal
from app.models.user import OtpCode
from app.services import otp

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


class LoginTest(ApiTest):
    def setUp(self):
        self.phone = next(_numbers)

    def ask(self, phone=None):
        return self.client.post("/auth/request-otp", json={"phone": phone or self.phone})

    def verify(self, code, phone=None):
        return self.client.post("/auth/verify-otp", json={"phone": phone or self.phone, "code": code})

    def live(self, **changes):
        return mock.patch.multiple(settings, ENV="prod", **changes)

    def twilio(self, fake, **changes):
        keys = dict(TWILIO_ACCOUNT_SID="AC", TWILIO_AUTH_TOKEN="t", TWILIO_VERIFY_SID="VA")
        self.enterContext(self.live(**(keys | changes)))
        self.enterContext(mock.patch.object(otp.httpx, "post", fake))
        return fake

    def rewind(self, **ago):
        """Pretend this number's codes were sent earlier."""
        with SessionLocal() as db:
            for row in db.scalars(select(OtpCode).where(OtpCode.phone == self.phone)):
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


if __name__ == "__main__":
    unittest.main()
