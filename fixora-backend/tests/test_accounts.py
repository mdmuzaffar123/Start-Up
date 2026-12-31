"""Logging in by email, Google and Apple, and joining a number and an email in one account."""
import re
import unittest
from unittest import mock
from html import unescape
from urllib.parse import parse_qs, urlsplit

import jwt
from tests.base import ApiTest

from app.core.config import settings
from app.services import email as mail, social

_n = iter(range(100_000))
BACK = "fixora://social"


def link_back(page) -> str:
    """Where the page's "Open Fixora" button goes."""
    return unescape(re.search(r'<a class="go" id="go" href="([^"]+)">Open Fixora</a>', page.text)[1])


class FakeBrevo:
    def __init__(self, status=201):
        self.status, self.sent = status, []

    def __call__(self, url, headers=None, json=None, timeout=None):
        self.sent.append((headers["api-key"], json["to"][0]["email"], json["subject"], json["textContent"]))
        return mock.Mock(status_code=self.status, text="no")


class AccountsTest(ApiTest):
    def setUp(self):
        n = next(_n)
        self.email, self.phone = f"asha{n}@example.com", f"+9180000{n:05d}"

    def ask(self, **to):
        return self.client.post("/auth/request-otp", json=to)

    def log_in(self, **to):
        code = self.ask(**to).json()["dev_code"]
        r = self.client.post("/auth/verify-otp", json={**to, "code": code})
        self.assertEqual(r.status_code, 200, r.text)
        return r.json()["user"], {"Authorization": f"Bearer {r.json()['access_token']}"}

    def link(self, auth, **to):
        code = self.ask(**to).json()["dev_code"]
        return self.client.post("/auth/link", json={**to, "code": code}, headers=auth)

    def live(self, fake=None, **keys):
        self.enterContext(mock.patch.multiple(settings, **{"ENV": "prod"} | keys))
        if fake:
            self.enterContext(mock.patch.object(mail.httpx, "post", fake))
        return fake

    # --- Email codes

    def test_email_login_is_one_account_however_it_is_typed(self):
        first, _ = self.log_in(email=self.email)
        again, _ = self.log_in(email=f" {self.email.upper()} ")
        self.assertEqual((first["id"], first["login_email"], first["email"], first["phone"]), (again["id"], self.email, self.email, ""))

    def test_asks_for_one_real_address(self):
        for bad in ({}, {"email": "asha"}, {"email": "a@b"}, {"email": "a b@example.com"}, {"email": "a@example.com, b@example.com"}, {"email": self.email, "phone": self.phone}):
            self.assertEqual(self.ask(**bad).status_code, 422, bad)

    def test_real_email(self):
        fake = self.live(FakeBrevo(), BREVO_API_KEY="xkeysib", EMAIL_FROM="hello@fixora.example")
        r = self.ask(email=self.email).json()
        self.assertEqual((r["channel"], r["dev_code"], r["can_use_sms"]), ("email", None, False))
        key, to, subject, text = fake.sent[0]
        code = re.search(r"\d{6}", subject)[0]
        self.assertEqual((key, to), ("xkeysib", self.email))
        self.assertIn(code, text)
        self.assertEqual(self.ask(email=self.email).status_code, 429)
        self.assertEqual(self.client.post("/auth/verify-otp", json={"email": self.email, "code": code}).status_code, 200)

    def test_email_problems_on_a_live_server(self):
        self.live()
        self.assertEqual(self.ask(email=self.email).status_code, 503)
        fake = self.live(FakeBrevo(status=401), BREVO_API_KEY="bad", EMAIL_FROM="hello@fixora.example")
        self.assertEqual(self.ask(email=self.email).status_code, 502)
        self.live(EMAIL_DAILY_LIMIT=0)
        self.assertEqual((self.ask(email="new" + self.email).status_code, len(fake.sent)), (429, 1))

    def test_emails_do_not_use_up_the_sms_limit(self):
        self.live(FakeBrevo(), BREVO_API_KEY="xkeysib", EMAIL_FROM="hello@fixora.example", SMS_DAILY_LIMIT=0)
        self.assertEqual(self.ask(email=self.email).status_code, 200)

    def test_an_address_typed_in_a_profile_opens_nothing(self):
        victim, auth = self.log_in(phone=self.phone)
        self.client.patch("/auth/me", json={"name": "Asha", "email": self.email}, headers=auth)
        self.assertNotEqual(self.log_in(email=self.email)[0]["id"], victim["id"])

    # --- One account, two ways in

    def test_adding_a_number(self):
        user, auth = self.log_in(email=self.email)
        saved = self.client.post("/addresses", json={"label": "Home", "line": "Flat 1", "area": "Sector 62, Noida", "pincode": "201309"}, headers=auth).json()
        self.address_ids[auth["Authorization"]] = saved["id"]
        r = self.book(auth)
        self.assertEqual(r.status_code, 400)
        self.assertIn("mobile number", r.json()["detail"])
        self.assertEqual(self.client.post("/auth/link", json={"phone": self.phone, "code": "000000"}, headers=auth).status_code, 400)
        self.assertEqual(self.link(auth, phone=self.phone).json()["phone"], self.phone)
        self.assertEqual(self.book(auth).status_code, 201)
        self.assertEqual(self.log_in(phone=self.phone)[0]["id"], user["id"])
        self.assertEqual(self.link(auth, phone="+918999999999").status_code, 400)  # it has one already

    def test_adding_an_email(self):
        user, auth = self.log_in(phone=self.phone)
        self.assertEqual(self.link(auth, email=self.email).json()["login_email"], self.email)
        self.assertEqual(self.log_in(email=self.email)[0]["id"], user["id"])

    def test_someone_elses_number_is_not_taken_over(self):
        owner, _ = self.log_in(phone=self.phone)
        _, auth = self.log_in(email=self.email)
        self.assertEqual(self.link(auth, phone=self.phone).status_code, 409)
        self.assertEqual(self.log_in(phone=self.phone)[0]["id"], owner["id"])

    def test_working_needs_a_number(self):
        _, auth = self.log_in(email=self.email)
        body = {"name": "Rohit Kumar", "trades": ["ac"], "experienceYears": 5, "pincode": "201309", "aadhaarLast4": "1234", "consent": True}
        self.assertEqual(self.client.post("/partner/register", json=body, headers=auth).status_code, 400)
        self.link(auth, phone=self.phone)
        self.assertEqual(self.client.post("/partner/register", json=body, headers=auth).json()["phone"], self.phone)
        self.assertEqual(self.client.post("/partner/register", json=body | {"consent": False}, headers=auth).status_code, 422)

    # --- Google and Apple

    def start(self, provider="google", back=BACK):
        return self.client.post("/auth/social/start", json={"provider": provider, "back": back})

    def finish(self, code, key):
        return self.client.post("/auth/social/finish", json={"code": code, "key": key})

    def test_practice_login(self):
        for provider in ("google", "apple"):
            s = self.start(provider).json()
            path = s["url"].removeprefix("http://testserver")
            self.assertIn(f"this is not {provider.title()}", self.client.get(path).text)
            state = parse_qs(urlsplit(path).query)["state"][0]
            r = self.client.post("/auth/social/test", data={"state": state, "email": self.email.upper(), "name": "Asha Rao"}, follow_redirects=False)
            self.assertEqual(r.headers["cache-control"], "no-store")
            self.assertTrue(link_back(r).startswith(BACK + "?code="))
            code = parse_qs(urlsplit(link_back(r)).query)["code"][0]
            self.assertEqual(self.finish(code, "someone-elses-key").status_code, 400)
            user = self.finish(code, s["key"]).json()["user"]
            self.assertEqual((user["login_email"], user["name"]), (self.email, "Asha Rao"))
            self.assertEqual(self.client.get("/auth/me", headers={"Authorization": f"Bearer {code}"}).status_code, 401)
            self.assertEqual(self.finish(state, s["key"]).status_code, 400)
        self.assertEqual(self.log_in(email=self.email)[0]["id"], user["id"])  # the same person as by email

    def test_only_goes_back_to_the_app(self):
        for bad in ("https://evil.example", "http://localhost.evil.example", "javascript:alert(1)", "fixora.evil.example"):
            self.assertEqual(self.start(back=bad).status_code, 400, bad)
        self.assertEqual(self.start(back="exp://192.168.1.5:8081/--/social").status_code, 200)
        self.live(GOOGLE_CLIENT_ID="id", GOOGLE_CLIENT_SECRET="s")
        self.assertEqual(self.start(back="exp://192.168.1.5:8081/--/social").status_code, 400)
        self.assertEqual(self.start().status_code, 200)

    def test_live_server_offers_only_what_works(self):
        self.assertEqual(self.client.get("/auth/methods").json(), {"email": True, "google": True, "apple": True})
        self.live()
        self.assertEqual(self.client.get("/auth/methods").json(), {"email": False, "google": False, "apple": False})
        self.assertEqual(self.start().status_code, 503)

    def test_google(self):
        self.live(GOOGLE_CLIENT_ID="id-1", GOOGLE_CLIENT_SECRET="s", PUBLIC_URL="https://api.fixora.example/")
        s = self.start().json()
        query = parse_qs(urlsplit(s["url"]).query)
        self.assertEqual(query["redirect_uri"], ["https://api.fixora.example/auth/google/callback"])

        def come_back(**person):
            claims = {"aud": "id-1", "email": self.email, "email_verified": True, "name": "Asha"} | person
            reply = mock.Mock(json=lambda: {"id_token": jwt.encode(claims, "x" * 32)})
            with mock.patch.object(social.httpx, "post", return_value=reply):
                return self.client.get("/auth/google/callback", params={"state": query["state"][0], "code": "g"}, follow_redirects=False)

        self.assertEqual(come_back(email_verified=False).status_code, 400)
        self.assertEqual(come_back(aud="another-app").status_code, 400)
        code = parse_qs(urlsplit(link_back(come_back())).query)["code"][0]
        self.assertEqual(self.finish(code, s["key"]).json()["user"]["login_email"], self.email)
        cancelled = self.client.get("/auth/google/callback", params={"state": query["state"][0], "error": "access_denied"}, follow_redirects=False)
        self.assertEqual(link_back(cancelled), BACK + "?cancelled=1")
        self.assertEqual(self.client.get("/auth/google/callback", params={"state": "made-up", "code": "g"}).status_code, 400)


if __name__ == "__main__":
    unittest.main()
