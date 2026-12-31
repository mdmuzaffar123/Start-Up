import contextlib
import io
import unittest
from concurrent.futures import ThreadPoolExecutor
from unittest import mock

from tests.base import TOMORROW, ApiTest

from sqlalchemy import create_engine, text

from app import admin
from app.core.config import settings
from app.core.database import Base
from app.db.upgrade import add_missing_columns

WORKER = {
    "name": "Rohit Kumar", "trades": ["ac"], "experienceYears": 6,
    "pincode": "201309", "aadhaarLast4": "1234", "consent": True,
}


class PartnerTest(ApiTest):
    def setUp(self):
        super().setUp()
        self.worker = self.new_worker()

    def p(self, method, path, auth=None, **body):
        kw = {"json": body} if method == "post" else {}
        return getattr(self.client, method)(f"/partner{path}", headers=auth or self.worker, **kw)

    def new_worker(self, approve=True, **changes):
        auth = self.login()
        r = self.p("post", "/register", auth, **(WORKER | changes))
        self.assertEqual(r.status_code, 201, r.text)
        if approve:
            self.p("post", "/dev-approve", auth)
        return auth

    def job(self, code, action, auth=None, **body):
        return self.p("post", f"/jobs/{code}/{action}", auth, **body)

    def jobs(self, auth=None):
        return self.p("get", "/jobs", auth).json()

    def open_codes(self, auth=None):
        return [j["code"] for j in self.jobs(auth)["open"]]

    def mine(self, code, auth=None):
        return next(j for j in self.jobs(auth)["mine"] if j["code"] == code)

    def booking(self, code):
        return next(b for b in self.listed() if b["code"] == code)

    # Registration

    def test_registration(self):
        new = self.login()
        self.assertIsNone(self.p("get", "/me", new).json())
        for bad in [{"trades": []}, {"aadhaarLast4": "123412341234"}, {"consent": False}, {"pincode": "1"}]:
            self.assertEqual(self.p("post", "/register", new, **(WORKER | bad)).status_code, 422, bad)
        self.assertEqual(self.p("post", "/register", new, **(WORKER | {"trades": ["magic"]})).status_code, 400)
        sneaky = self.p("post", "/register", new, **WORKER, status="approved")
        self.assertEqual((sneaky.status_code, sneaky.json()["status"]), (201, "pending"))
        self.assertNotIn("1234", sneaky.text)
        self.assertEqual(self.p("post", "/register", new, **WORKER).status_code, 409)

    def test_only_approved_workers_get_in(self):
        code = self.book().json()["code"]
        for auth, status in [(self.login(), 404), (self.new_worker(approve=False), 403)]:
            self.assertEqual(self.p("get", "/jobs", auth).status_code, status)
            self.assertEqual(self.p("get", "/earnings", auth).status_code, status)
            self.assertEqual(self.job(code, "accept", auth).status_code, status)
        self.assertEqual(self.client.get("/partner/jobs").status_code, 401)

    def test_command_line_approval(self):
        auth = self.new_worker(approve=False)
        phone = self.p("get", "/me", auth).json()["phone"]
        with contextlib.redirect_stdout(io.StringIO()) as out:
            self.assertEqual(admin.main(["approve", phone]), 0)
            self.assertEqual(admin.main(["approve", "+910"]), 1)
            admin.main(["list"])
        self.assertIn(phone, out.getvalue())
        self.assertEqual(self.p("get", "/jobs", auth).status_code, 200)
        with contextlib.redirect_stdout(io.StringIO()):
            admin.main(["reject", phone])
        self.assertEqual(self.p("get", "/jobs", auth).status_code, 403)

    # Finding and taking jobs

    def test_open_job_hides_the_customer(self):
        code = self.book().json()["code"]
        r = self.p("get", "/jobs")
        job = next(j for j in r.json()["open"] if j["code"] == code)
        self.assertEqual((job["area"], job["payout"]), ("Sector 62, Noida 201309", 491))
        for secret in ["Flat 12", "Asha", "startOtp", "+917", self.booking(code)["startOtp"] + '"']:
            self.assertNotIn(secret, r.text)

    def test_only_matching_trades_and_when_online(self):
        ac = self.book().json()["code"]
        mixed = self.book(
            items=[{"serviceId": "ac-service", "qty": 1}, {"serviceId": "tap-leak", "qty": 1}], expectedTotal=1001
        ).json()["code"]
        self.assertIn(ac, self.open_codes())
        self.assertNotIn(mixed, self.open_codes())
        self.assertEqual(self.job(mixed, "accept").status_code, 409)
        self.assertIn(mixed, self.open_codes(self.new_worker(trades=["ac", "plumbing"])))
        self.p("post", "/online", online=False)
        self.assertEqual(self.open_codes(), [])
        self.assertEqual(self.job(ac, "accept").status_code, 409)

    def test_own_booking_is_not_offered_in_production(self):
        both = self.new_worker()
        code = self.book(both).json()["code"]
        self.assertIn(code, self.open_codes(both))
        with mock.patch.object(settings, "ENV", "prod"):
            self.assertNotIn(code, self.open_codes(both))
            self.assertEqual(self.job(code, "accept", both).status_code, 409)

    def test_one_job_goes_to_one_worker(self):
        code = self.book().json()["code"]
        workers = [self.new_worker() for _ in range(6)]
        with ThreadPoolExecutor(6) as pool:
            rs = list(pool.map(lambda w: self.job(code, "accept", w).status_code, workers))
        self.assertEqual(sorted(rs), [200] + [409] * 5)
        winner, loser = workers[rs.index(200)], workers[rs.index(409)]
        self.assertNotIn(code, self.open_codes(loser))
        for action, body in [("release", {}), ("set-off", {}), ("start", {"startCode": "0000"}), ("complete", {"paymentCollected": True})]:
            self.assertEqual(self.job(code, action, loser, **body).status_code, 404)
        self.assertEqual(self.mine(code, winner)["status"], "assigned")

    def test_cannot_take_two_jobs_at_once(self):
        a, b = (self.book().json()["code"] for _ in range(2))
        self.assertEqual(self.job(a, "accept").status_code, 200)
        self.assertEqual(self.job(b, "accept").status_code, 409)

    # Doing the job

    def test_whole_job(self):
        booked = self.book().json()
        code = booked["code"]
        self.assertIsNone(booked["proName"])
        taken = self.job(code, "accept").json()
        self.assertEqual((taken["customerName"], taken["address"]), ("Asha", booked["address"]))
        self.assertNotIn("startOtp", taken)
        seen = self.booking(code)
        self.assertEqual((seen["status"], seen["proName"]), ("assigned", "Rohit Kumar"))
        self.assertTrue(seen["proPhone"].startswith("+91"))

        self.assertEqual(self.job(code, "start", startCode=booked["startOtp"]).status_code, 409)
        self.assertEqual(self.job(code, "set-off").json()["status"], "on_the_way")
        self.assertEqual(self.act(code, "cancel").status_code, 409)
        self.assertEqual(self.job(code, "release").status_code, 409)
        self.assertEqual(self.job(code, "complete", paymentCollected=True).status_code, 409)
        self.assertEqual(self.act(code, "rate", rating=5).status_code, 409)

        self.assertEqual(self.job(code, "start", startCode=booked["startOtp"]).json()["status"], "in_progress")
        done = self.job(code, "complete", paymentCollected=True).json()
        self.assertEqual((done["status"], done["paymentStatus"]), ("completed", "collected"))
        self.assertEqual([done[k] for k in ("customerName", "customerPhone", "address")], [None] * 3)
        self.assertIsNone(self.booking(code)["proPhone"])
        self.assertEqual(self.job(code, "complete", paymentCollected=True).status_code, 409)

        self.assertEqual(self.act(code, "rate", rating=6).status_code, 422)
        self.assertEqual(self.act(code, "rate", rating=4, tags=["Polite"]).json()["rating"], 4)
        e = self.p("get", "/earnings").json()
        self.assertEqual((e["today"], e["week"], e["allTime"], e["jobsDone"], e["rating"]), (491, 491, 491, 1, 4))
        self.assertEqual((e["collected"], e["owedToFixora"]), (707, 707 - 491))
        self.assertEqual(sum(d["amount"] for d in e["days"]), 491)

    def test_uncollected_payment_stays_due(self):
        b = self.book().json()
        self.job(b["code"], "accept")
        self.job(b["code"], "set-off")
        self.job(b["code"], "start", startCode=b["startOtp"])
        self.assertEqual(self.job(b["code"], "complete", paymentCollected=False).json()["paymentStatus"], "due")
        self.assertEqual(self.p("get", "/earnings").json()["owedToFixora"], -491)

    def test_guessing_the_start_code_is_blocked(self):
        b = self.book().json()
        self.job(b["code"], "accept")
        self.job(b["code"], "set-off")
        wrong = "0000" if b["startOtp"] != "0000" else "1111"
        got = [self.job(b["code"], "start", startCode=wrong).status_code for _ in range(6)]
        self.assertEqual(got, [400] * 5 + [429])
        self.assertEqual(self.job(b["code"], "start", startCode=b["startOtp"]).status_code, 429)
        self.assertEqual(self.booking(b["code"])["status"], "on_the_way")

    def test_set_off_only_on_the_day_in_production(self):
        code = self.book().json()["code"]  # tomorrow
        self.job(code, "accept")
        with mock.patch.object(settings, "ENV", "prod"):
            self.assertEqual(self.job(code, "set-off").status_code, 409)

    def test_giving_up_or_moving_a_job_reopens_it(self):
        code = self.book().json()["code"]
        self.job(code, "accept")
        self.assertEqual(self.job(code, "release").status_code, 200)
        self.assertEqual((self.booking(code)["status"], self.booking(code)["proName"]), ("confirmed", None))
        self.assertIn(code, self.open_codes())

        self.job(code, "accept")
        moved = self.act(code, "reschedule", date=TOMORROW, time="16:00").json()
        self.assertEqual((moved["status"], moved["proName"]), ("confirmed", None))
        self.assertNotIn("assigned", moved["history"])
        self.assertEqual(self.job(code, "set-off").status_code, 404)

    def test_customer_cancelling_an_accepted_job(self):
        code = self.book().json()["code"]
        self.job(code, "accept")
        self.assertEqual(self.act(code, "cancel").status_code, 200)
        self.assertEqual((self.mine(code)["status"], self.mine(code)["address"]), ("cancelled", None))
        self.assertEqual(self.job(code, "set-off").status_code, 409)


class UpgradeTest(unittest.TestCase):
    def test_new_columns_reach_an_old_database(self):
        engine = create_engine("sqlite://")
        Base.metadata.create_all(engine)
        with engine.begin() as c:
            c.execute(text("INSERT INTO users (phone, name, email, role, created_at) VALUES ('+911','','','customer','2026-01-01')"))
            c.execute(text("ALTER TABLE bookings DROP COLUMN payout"))
            c.execute(text("ALTER TABLE bookings DROP COLUMN code_locked_until"))
        self.assertEqual(add_missing_columns(engine), ["bookings.payout", "bookings.code_locked_until"])
        self.assertEqual(add_missing_columns(engine), [])
        with engine.begin() as c:
            self.assertEqual(c.execute(text("SELECT count(*) FROM users")).scalar(), 1)
