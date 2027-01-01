"""The assistant: it has to understand, answer with what is true now, and only do what was asked."""
import pathlib
import re
import unittest
from datetime import date, datetime, timedelta
from unittest import mock

from tests.base import ApiTest

from sqlalchemy import update

from app.core.database import SessionLocal
from app.models.booking import Booking
from app.services import assistant
from app.services.slots import IST

IN_3_DAYS = (datetime.now(IST).date() + timedelta(days=3)).isoformat()


class AssistantTest(ApiTest):
    def ask(self, message=None, auth="me", **body):
        headers = self.auth if auth == "me" else auth or {}
        r = self.client.post("/assistant", json=({"message": message} if message else {}) | body, headers=headers)
        self.assertEqual(r.status_code, 200, r.text)
        return r.json()

    def tap(self, answer, label):
        button = next((b for b in answer["buttons"] if b["label"] == label), None)
        self.assertIsNotNone(button, f"no {label!r} in {answer}")
        return self.ask(command=button["command"])

    def type(self, answer, message):
        return self.ask(message, expecting=answer["expecting"])

    def code(self, **changes):
        return self.book(**changes).json()["code"]

    def booking(self, code):
        return next(b for b in self.listed() if b["code"] == code)

    def worker(self):
        auth = self.login()
        self.client.post("/partner/register", headers=auth, json={
            "name": "Rohit Kumar", "trades": ["ac"], "experienceYears": 5, "pincode": "201309", "aadhaarLast4": "1234", "consent": True})
        self.client.post("/partner/dev-approve", headers=auth)
        return auth

    def job(self, auth, code, action, **body):
        r = self.client.post(f"/partner/jobs/{code}/{action}", json=body, headers=auth)
        self.assertEqual(r.status_code, 200, r.text)

    def test_follows_a_visit_as_it_happens(self):
        code, rohit = self.code(), self.worker()
        for who in ("partner", "professional"):
            self.assertIn("still finding a partner", self.ask(f"where is my {who}?")["text"])
        self.job(rohit, code, "accept")
        self.assertIn("Rohit has accepted", self.ask("mera booking ka status kya hai")["text"])
        self.job(rohit, code, "set-off")
        self.assertIn("isn't sharing its position", self.ask("kahan hai")["text"])
        with SessionLocal() as db:  # about 3 km north of the visit
            db.execute(update(Booking).where(Booking.code == code).values(lat=28.6, lng=77.3))
            db.commit()
        self.client.post("/partner/location", json={"lat": 28.627, "lng": 77.3}, headers=rohit)
        now = self.ask("how long until he arrives")
        self.assertRegex(now["text"], r"Rohit is 3\.0 km away, about \d+ min")
        self.assertIn("Call Rohit", [b["label"] for b in now["buttons"]])
        self.job(rohit, code, "start", startCode=self.booking(code)["startOtp"])
        self.assertIn("started work", self.ask("status")["text"])
        self.assertIn("can't be changed", self.ask("cancel my booking")["text"])
        self.job(rohit, code, "complete", paymentCollected=True)
        self.assertIn("don't have an upcoming", self.ask("where is my professional")["text"])
        self.assertEqual(self.ask("download invoice")["buttons"][0]["href"], f"/rate?code={code}")
        self.assertIn("repeat visit is free", self.ask("AC is still not cooling after the visit")["text"])

    def test_late_professional(self):
        code = self.code()
        self.job(self.worker(), code, "accept")
        with SessionLocal() as db:
            db.execute(update(Booking).where(Booking.code == code).values(date=datetime.now(IST).date() - timedelta(days=1)))
            db.commit()
        self.assertIn("hasn't set off yet", self.ask("he is late")["text"])

    def test_moves_a_booking_with_taps(self):
        code = self.code()
        days = self.ask("I want to reschedule")
        times = self.ask(command=days["buttons"][-1]["command"])
        done = self.tap(times, "3:00 PM")
        self.assertTrue(done["changed"])
        moved = self.booking(code)
        self.assertEqual((moved["time"], moved["date"]), ("15:00", days["buttons"][-1]["command"]["date"]))

    def test_moves_a_booking_by_typing(self):
        code = self.code()
        day = date.fromisoformat(IN_3_DAYS)
        ask = self.ask(f"move my booking to {day.day} {day:%b} at 4pm")
        self.assertEqual(self.booking(code)["time"], "11:00")  # nothing until they say yes
        self.assertFalse(ask["changed"])
        self.assertTrue(self.type(ask, "haan kar do")["changed"])
        self.assertEqual((self.booking(code)["date"], self.booking(code)["time"]), (IN_3_DAYS, "16:00"))
        ask = self.type(self.ask("time change karna hai"), f"{day:%A}")
        self.assertIn("Pick a time", ask["text"])
        self.assertIn("isn't free", self.type(ask, "2 pm")["text"])
        self.assertIn("at 9:00 AM?", self.type(ask, "9")["text"])

    def test_cancels_only_after_yes(self):
        code = self.code()
        ask = self.ask("cancel karna hai")
        self.assertIn("nothing to refund", ask["text"])
        self.assertEqual(self.booking(code)["status"], "confirmed")
        for unclear in ("ok but when will he come", "what is the price of sofa cleaning"):
            self.type(ask, unclear)
        self.assertIn("No change made", self.type(ask, "no don't")["text"])
        self.assertEqual(self.booking(code)["status"], "confirmed")
        self.assertTrue(self.tap(ask, "Yes, cancel it")["changed"])
        self.assertEqual(self.booking(code)["status"], "cancelled")
        self.assertIn("can't be changed", self.tap(ask, "Yes, cancel it")["text"])  # tapped again

    def test_refund_after_cancelling_a_paid_booking(self):
        self.assertIn("can't see a refund", self.ask("refund status")["text"])
        code = self.code(paymentMethod="online")
        self.pay_demo(purpose="booking", bookingCode=code)
        self.assertIn("goes back the way you paid", self.ask("cancel it")["text"])
        self.ask(command={"name": "cancel_yes", "code": code})
        self.assertIn(f"₹765 for AC service & gas refill ({code}) was sent back", self.ask("paisa wapas kab milega")["text"])

    def test_asks_which_booking(self):
        first, second = self.code(), self.code(time="15:00")
        ask = self.ask("cancel")
        self.assertEqual({b["command"]["code"] for b in ask["buttons"]}, {first, second})
        self.assertIn(second, [b["command"]["code"] for b in self.ask(f"cancel {second}")["buttons"]])

    def test_other_peoples_bookings_stay_private(self):
        code, stranger = self.code(), self.login()
        for name in ("status", "cancel_yes", "cancel", "move"):
            answer = self.ask(auth=stranger, command={"name": name, "code": code})
            self.assertNotIn("AC service", answer["text"])
        self.assertIn("don't have an upcoming", self.ask(f"where is {code}", auth=stranger)["text"])
        self.assertEqual(self.booking(code)["status"], "confirmed")

    def test_sends_messages_to_the_team(self):
        ask = self.ask("I want to talk to a human")
        self.assertTrue(self.type(ask, "The professional broke my lamp")["changed"])
        self.tap(self.ask("do you repair spaceships"), "Yes, send it")
        self.assertIn("haven't sent", self.type(ask, "no")["text"])
        sent = [t["message"] for t in self.client.get("/support", headers=self.auth).json()]
        self.assertEqual(sent, ["do you repair spaceships", "The professional broke my lamp"])

    def test_works_before_logging_in(self):
        price = self.ask("ac service price", auth=None)
        self.assertIn("₹599", price["text"])
        self.assertIn("₹765 in all", price["text"])
        for private in ("where is my professional", "cancel my booking", "wallet balance", "refund", "talk to a human"):
            self.assertEqual(self.ask(private, auth=None)["buttons"][0]["href"], "/login", private)
        self.assertEqual(self.ask(auth=None, command={"name": "cancel_yes", "code": "FIX-ABCDEF"})["buttons"][0]["href"], "/login")
        bad = self.client.post("/assistant", json={"message": "hi"}, headers={"Authorization": "Bearer nope"})
        self.assertEqual(bad.status_code, 401)

    def test_understands(self):
        for message, expected in {
            "my tap is leaking": "Tap & pipe leak repair",
            "nal tapak raha hai": "Tap & pipe leak repair",
            "एसी ठीक करवाना है": "AC service",
            "sofa cleaning kitne ka hai": "Sofa shampoo",
            "i need cleaning": "These should help",
            "fan not working": "Fan installation or repair: ₹249",
            "wallet balance": "Your wallet has",
            "what is in my account": "I don't know",
            "any coupon?": "FIXORA20",
            "what is fixora plus": "₹499 a year",
            "refer a friend": "₹150",
            "how can i pay": "Nothing is due",
            "change my address": "Rose Apartments",
            "is there a cancellation fee": "Cancelling is free",
            "he threatened me": "call 112",
            "thanks a lot": "Happy to help",
            "namaste": "What do you need?",
            "रद्द करो": "don't have an upcoming",
        }.items():
            self.assertIn(expected, self.ask(message)["text"], message)

    def test_dates_and_times(self):
        friday = datetime(2027, 1, 1, 10, tzinfo=IST)
        with mock.patch.object(assistant, "datetime", mock.Mock(now=lambda tz: friday)):
            for text, day in {"tomorrow": 2, "kal": 2, "parso": 3, "day after tomorrow": 3, "monday": 4, "4 jan": 4, "4th january": 4, "friday": 1}.items():
                self.assertEqual(assistant._find_day(f" {text} "), date(2027, 1, day), text)
            for nothing in ("something", "money", "sath", "31 feb"):
                self.assertIsNone(assistant._find_day(f" {nothing} "), nothing)
        for text, time in {"3 pm": "15:00", "3 baje": "15:00", "11 am": "11:00", "at 4": "16:00", "12 pm": "12:00", "at 10:30": "10:30", "4 jan": None, "99 pm": None}.items():
            self.assertEqual(assistant._find_time(f" {text} "), time, text)

    def test_every_button_opens_a_real_screen(self):
        source = pathlib.Path(assistant.__file__).read_text(encoding="utf-8")
        app = pathlib.Path(__file__).resolve().parents[2] / "fixora-app" / "app"
        for href in set(re.findall(r'href=f?"(/[^"?{]*)', source)):
            path = app / href.strip("/")
            found = path.with_suffix(".tsx").exists() or (path / "index.tsx").exists() or (path / "(tabs)" / "index.tsx").exists() or href == "/service/"
            self.assertTrue(found, href)


if __name__ == "__main__":
    unittest.main()
