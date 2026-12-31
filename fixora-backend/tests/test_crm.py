"""The admin website: income numbers, bookings, customers, workers, visits and the log of changes."""
import uuid
from datetime import date, datetime, timedelta, timezone
from unittest import mock

from tests.base import TOMORROW, ApiTest
from tests.test_partner import WORKER

from sqlalchemy import update

from app.core.config import settings
from app.core.database import SessionLocal
from app.models.booking import Booking
from app.services.slots import IST

TODAY = datetime.now(IST).date()
PATHS = ["/dashboard?start=2026-12-01&end=2026-12-02", "/now", "/log", "/bookings", "/bookings/FIX-AAAAAA", "/bookings/FIX-AAAAAA/workers",
         "/customers", "/customers/1", "/workers", "/workers/1"]


class CrmTest(ApiTest):
    def setUp(self):
        super().setUp()
        self.boss = self.login()
        self.boss_phone = self.me(self.boss)["phone"]
        self.pro = self.worker()

    def me(self, auth):
        return self.client.get("/auth/me", headers=auth).json()

    def worker(self, **changes):
        auth = self.login()
        self.client.post("/partner/register", json=WORKER | changes, headers=auth)
        self.client.post("/partner/dev-approve", headers=auth)
        return auth

    def admin(self, method, path, auth=None, **body):
        with mock.patch.object(settings, "ADMIN_PHONES", self.boss_phone):
            return self.client.request(method, f"/admin/api{path}", json=body or None, headers=auth or self.boss)

    def ok(self, method, path, **body):
        r = self.admin(method, path, **body)
        self.assertEqual(r.status_code, 200, r.text)
        return r.json()

    def finish(self, code, pro=None, collected=True):
        pro = pro or self.pro
        job = f"/partner/jobs/{code}"
        self.client.post(f"{job}/accept", headers=pro)
        self.client.post(f"{job}/set-off", headers=pro)
        otp = next(b for b in self.listed() if b["code"] == code)["startOtp"]
        self.client.post(f"{job}/start", json={"startCode": otp}, headers=pro)
        r = self.client.post(f"{job}/complete", json={"paymentCollected": collected}, headers=pro)
        self.assertEqual(r.status_code, 200, r.text)

    def money(self, start=TODAY, end=TODAY):
        return self.ok("GET", f"/dashboard?start={start}&end={end}")

    def test_only_admins(self):
        for path in PATHS:
            self.assertEqual(self.admin("GET", path, self.auth).status_code, 403, path)
            self.assertEqual(self.client.get(f"/admin/api{path}").status_code, 401, path)
        me = self.me(self.auth)["id"]
        for path in ("/bookings/X/cancel", "/bookings/X/assign", "/bookings/X/move", f"/customers/{me}/block", f"/customers/{me}/unblock"):
            self.assertEqual(self.admin("POST", path, self.auth).status_code, 403, path)

    # --- Income

    def test_income_is_split_correctly(self):
        before = self.money()["totals"]
        self.finish(self.book().json()["code"])
        self.finish(self.book(time="12:00").json()["code"], collected=False)
        self.book(time="13:00")  # not done yet, so it earns nothing
        out = self.money()
        gained = {k: v - before[k] for k, v in out["totals"].items()}
        self.assertEqual((gained["sales"], gained["workers"], gained["gst"], gained["income"]), (1530, 982, 234, 314))
        self.assertEqual((gained["jobs"], gained["bookings"], gained["unpaid"], gained["newCustomers"]), (2, 3, 765, 0))
        for d in (out, self.money(TODAY - timedelta(days=6)), self.money(TODAY - timedelta(days=200))):
            self.assertEqual({"sales": sum(b["sales"] for b in d["buckets"]), "jobs": sum(b["jobs"] for b in d["buckets"])},
                             {k: d["totals"][k] for k in ("sales", "jobs")}, d["by"])
        self.assertEqual(sum(s["amount"] for s in out["services"]) >= 1198, True)

    def test_ranges(self):
        self.assertEqual(self.money()["by"], "hour")
        week = self.money(TODAY - timedelta(days=6))
        self.assertEqual((week["by"], len(week["buckets"]), week["buckets"][-1]["key"]), ("day", 7, TODAY.isoformat()))
        months = self.money(date(2025, 12, 1), date(2026, 11, 30))
        self.assertEqual((months["by"], [b["key"] for b in months["buckets"]][::11]), ("month", ["2025-12", "2026-11"]))
        for start, end in ((TODAY, TODAY + timedelta(days=1)), (TODAY, TODAY - timedelta(days=1)), (date(2020, 1, 1), TODAY)):
            self.assertEqual(self.admin("GET", f"/dashboard?start={start}&end={end}").status_code, 400)

    def test_day_is_indian(self):
        """11:30 pm in London is already the next day in India."""
        code = self.book().json()["code"]
        self.finish(code)
        with SessionLocal() as db:
            db.execute(update(Booking).where(Booking.code == code).values(completed_at=datetime(2024, 3, 31, 20, 0)))
            db.commit()
        self.assertEqual(self.money(date(2024, 3, 31), date(2024, 3, 31))["totals"]["jobs"], 0)
        april = self.money(date(2024, 4, 1), date(2024, 4, 1))
        self.assertEqual((april["totals"]["jobs"], april["buckets"][0]["key"], april["buckets"][0]["jobs"]), (1, "01", 1))
        compared = self.money(date(2024, 4, 2), date(2024, 4, 2))
        self.assertEqual((compared["totals"]["jobs"], compared["before"]["jobs"]), (0, 1))

    def test_visitors(self):
        before = self.money()["totals"]["visitors"]
        one, two = str(uuid.uuid4()), str(uuid.uuid4())
        for headers in ({}, {}, self.auth):
            self.assertEqual(self.client.post("/visits", json={"visitor": one}, headers=headers).status_code, 204)
        self.client.post("/visits", json={"visitor": two})
        self.assertEqual(self.client.post("/visits", json={"visitor": "<script>"}).status_code, 422)
        self.assertEqual(self.money()["totals"]["visitors"], before + 2)
        me = self.me(self.auth)["id"]
        self.assertEqual(self.ok("GET", f"/customers/{me}")["lastOpened"], TODAY.isoformat())
        self.assertEqual(self.client.get("/account/data", headers=self.auth).json()["days_app_was_opened"], [TODAY.isoformat()])
        with mock.patch("app.api.routes.visits.MAX_PER_DAY", 1):
            self.client.post("/visits", json={"visitor": str(uuid.uuid4())})
        self.assertEqual(self.money()["totals"]["visitors"], before + 2)

    def test_now(self):
        self.book()
        now = self.ok("GET", "/now")
        self.assertGreaterEqual(now["attention"]["noWorker"], 1)
        self.assertGreaterEqual(now["workersOnline"], 1)

    # --- Bookings

    def test_find_bookings(self):
        code = self.book(contactName="Zubeda 100%").json()["code"]
        for q in (code.lower(), "zubeda", "100%", self.me(self.auth)["phone"][3:]):
            found = self.ok("GET", f"/bookings?q={q.replace('%', '%25')}")
            self.assertEqual([r["code"] for r in found["rows"]], [code], q)
        self.assertEqual(self.ok("GET", "/bookings?q=%25%25")["total"], 0)
        self.assertIn(code, [r["code"] for r in self.ok("GET", f"/bookings?show=no_worker&q={code}")["rows"]])
        self.assertEqual(self.ok("GET", f"/bookings?show=completed&q={code}")["total"], 0)
        self.assertEqual(self.ok("GET", f"/bookings?q={code}&page=2")["rows"], [])

    def test_give_move_cancel(self):
        code = self.book().json()["code"]
        plumber, pro2 = self.worker(trades=["plumbing"]), self.worker()
        choices = [w["userId"] for w in self.ok("GET", f"/bookings/{code}/workers")]
        id1, id2, idp = (self.me(a)["id"] for a in (self.pro, pro2, plumber))
        self.assertIn(id1, choices)
        self.assertNotIn(idp, choices)

        d = self.ok("POST", f"/bookings/{code}/assign", partnerId=id1)
        self.assertEqual((d["status"], d["workerId"], d["income"]), ("assigned", id1, 157))
        self.assertNotIn("startOtp", d)  # only for the customer to give
        self.assertIn("New job for you", self.notes(self.pro))
        self.assertIn("Rohit Kumar is coming", self.notes())
        self.assertEqual(self.admin("POST", f"/bookings/{code}/assign", partnerId=id1).status_code, 400)
        self.ok("POST", f"/bookings/{code}/assign", partnerId=id2)
        self.assertIn("Job given to someone else", self.notes(self.pro))
        other = self.book().json()["code"]
        self.assertEqual(self.admin("POST", f"/bookings/{other}/assign", partnerId=id2).status_code, 409)  # busy then
        self.assertTrue(next(w for w in self.ok("GET", f"/bookings/{other}/workers") if w["userId"] == id2)["busy"])

        d = self.ok("POST", f"/bookings/{code}/move", date=TOMORROW, time="16:00")
        self.assertEqual((d["status"], d["workerId"], d["time"]), ("confirmed", None, "16:00"))
        self.assertEqual(self.admin("POST", f"/bookings/{code}/move", date=TOMORROW, time="16:30").status_code, 400)
        self.assertIn("Booking moved", self.notes())
        d = self.ok("POST", f"/bookings/{code}/cancel")
        self.assertEqual((d["status"], d["slots"]), ("cancelled", {}))
        self.assertIn("Booking cancelled", self.notes())
        self.assertEqual(self.admin("POST", f"/bookings/{code}/assign", partnerId=id1).status_code, 409)
        self.assertEqual(self.admin("POST", f"/bookings/{code}/cancel").status_code, 409)
        log = [r["action"] for r in self.ok("GET", "/log")["rows"]]
        self.assertEqual([a.split(code)[0].strip() for a in log[:4]], ["Cancelled", "Moved", "Gave", "Gave"])

    def test_cancelling_returns_the_money(self):
        code = self.book().json()["code"]
        self.pay_demo(purpose="booking", bookingCode=code)
        d = self.ok("POST", f"/bookings/{code}/cancel")
        self.assertEqual((d["paymentStatus"], d["payments"][0]["status"]), ("refunded", "refunded"))

    # --- People

    def test_customers(self):
        self.finish(self.book().json()["code"])
        me = self.me(self.auth)
        row = self.ok("GET", f"/customers?q={me['phone'][3:]}")["rows"][0]
        self.assertEqual((row["bookings"], row["spent"]), (1, 765))
        d = self.ok("GET", f"/customers/{me['id']}")
        self.assertEqual((d["spent"], len(d["jobs"]), len(d["addresses"])), (765, 1, 1))
        for sort in ("newest", "spent", "bookings", "nonsense"):
            self.ok("GET", f"/customers?sort={sort}")

    def test_blocking_a_customer(self):
        me = self.me(self.auth)
        self.assertTrue(self.ok("POST", f"/customers/{me['id']}/block")["blocked"])
        self.assertEqual(self.client.get("/account", headers=self.auth).status_code, 401)
        code = self.client.post("/auth/request-otp", json={"phone": me["phone"]}).json()["dev_code"]
        self.assertEqual(self.client.post("/auth/verify-otp", json={"phone": me["phone"], "code": code}).status_code, 403)
        self.assertFalse(self.ok("POST", f"/customers/{me['id']}/unblock")["blocked"])
        self.assertEqual(self.client.get("/account", headers=self.auth).status_code, 200)
        self.assertEqual(self.admin("POST", f"/customers/{self.me(self.boss)['id']}/block").status_code, 400)
        self.assertEqual(self.admin("POST", f"/customers/{self.me(self.pro)['id']}/block").status_code, 400)

    def test_workers(self):
        self.finish(self.book().json()["code"])
        me = self.me(self.pro)
        row = self.ok("GET", f"/workers?q={me['phone'][3:]}")["rows"][0]
        self.assertEqual((row["jobs"], row["earned"], row["owed"]), (1, 491, 274))
        d = self.ok("GET", f"/workers/{me['id']}")
        self.assertEqual((len(d["jobsList"]), d["payTo"], d["hasBank"]), (1, "", False))
        for show in ("pending", "approved", "rejected", "to_pay", "all"):
            for sort in ("newest", "jobs", "rating", "earned"):
                self.ok("GET", f"/workers?show={show}&sort={sort}")

    def test_blocking_a_worker_frees_their_jobs(self):
        who = self.me(self.pro)["id"]
        code = self.book().json()["code"]
        self.ok("POST", f"/bookings/{code}/assign", partnerId=who)
        self.ok("POST", f"/partners/{who}/reject")
        self.assertEqual(self.listed()[0]["status"], "confirmed")
        self.assertIn("Finding another professional", self.notes())
        self.ok("POST", f"/partners/{who}/approve")
        self.ok("POST", f"/bookings/{code}/assign", partnerId=who)
        self.client.post(f"/partner/jobs/{code}/set-off", headers=self.pro)
        self.assertEqual(self.admin("POST", f"/partners/{who}/reject").status_code, 409)
        self.assertEqual(self.ok("GET", f"/workers/{who}")["status"], "approved")


class DemoTest(ApiTest):
    def test_sample_data(self):
        """The practice database is made with the same rules as real bookings."""
        from app import demo

        with SessionLocal() as db:
            demo.fill(db, months=2, now=datetime.now(timezone.utc))
            made = db.query(Booking).filter(Booking.client_ref.like("demo-%")).all()
        self.assertGreater(len(made), 50)
        for b in made:
            self.assertEqual(b.total, b.item_total + b.visit_fee - b.discount + b.tax)
            self.assertEqual(b.status == "completed", b.completed_at is not None)
            self.assertEqual(b.status in ("confirmed", "cancelled"), b.partner_id is None, b.status)
