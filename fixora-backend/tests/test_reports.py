"""The owner's settings, and the reports."""
from datetime import datetime, timedelta

from tests.base import AdminTest
from tests.test_partner import WORKER

from app.services.slots import IST

TODAY = datetime.now(IST).date()
NAMES = ["income", "gst", "services", "areas", "visitors", "workers", "customers", "bookings"]


class ReportsTest(AdminTest):
    def setUp(self):
        super().setUp()
        self.start = self.ok("GET", "/settings")["rules"]
        self.undo.append(("/settings", self.start))

    def set(self, **changes):
        self.ok("POST", "/settings", self.ok("GET", "/settings")["rules"] | changes)

    def finish(self, collected=True, **more):
        pro = self.login()
        self.client.post("/partner/register", json=WORKER | {"name": "Report Worker"}, headers=pro)
        self.client.post("/partner/dev-approve", headers=pro)
        booking = self.book(**more).json()
        job = f"/partner/jobs/{booking['code']}"
        for step, body in (("accept", None), ("set-off", None), ("start", {"startCode": booking["startOtp"]}), ("complete", {"paymentCollected": collected})):
            r = self.client.post(f"{job}/{step}", json=body, headers=pro)
            self.assertEqual(r.status_code, 200, r.text)
        return booking

    def report(self, name, start=TODAY, end=TODAY, by="day"):
        return self.ok("GET", f"/reports/{name}?start={start}&end={end}&by={by}")

    # --- Settings

    def test_settings_change_new_bills_only(self):
        old = self.book().json()
        self.set(visitFee=99, gstPercent=5, platformFeePercent=25)
        rules = self.client.get("/rules").json()
        self.assertEqual((rules["visitFee"], rules["gstPercent"], rules["platformFeePercent"], rules["plusPlans"][1]["price"]), (99, 5, 25, 499))
        self.assertEqual(self.book(time="12:00").status_code, 409)  # the app still showed the old total
        new = self.book(time="12:00", expectedTotal=733).json()  # 599 + 99, and 5%
        self.assertEqual((new["tax"], new["gstPercent"], new["total"]), (35, 5, 733))
        d = self.ok("GET", f"/bookings/{new['code']}")
        self.assertEqual((d["payout"], d["income"]), (449, 249))
        again = next(b for b in self.listed() if b["code"] == old["code"])
        self.assertEqual((again["total"], again["gstPercent"]), (765, 18))
        self.assertEqual(self.log()[:3], ["Changed Fixora's share from 18% to 25%", "Changed the GST from 18% to 5%", "Changed the visit fee from ₹49 to ₹99"])

    def test_plus_and_rewards(self):
        self.set(plusPrice12m=599, plusPercent=15, referralReward=200, onlineCashback=0, companyGstin="09 abcde1234f1z5")
        account = self.account()
        self.assertEqual((account["plusPlans"][1]["price"], account["referral"]["reward"], account["onlineCashback"]), (599, 200, 0))
        self.assertEqual(self.pay_demo(purpose="plus", plan="12m")["amount"], 599)
        self.assertEqual(self.client.get("/rules").json()["companyGstin"], "09ABCDE1234F1Z5")
        bill = self.book(expectedTotal=601)  # 599 − 90, and 18%
        self.assertEqual(bill.status_code, 201, bill.text)
        code = bill.json()["code"]
        self.pay_demo(purpose="booking", bookingCode=code)
        answer = self.client.post("/assistant", json={"message": "what is fixora plus"}).json()["text"]
        self.assertIn("₹599 a year", answer)

    def test_settings_are_checked(self):
        for wrong in ({"visitFee": -1}, {"gstPercent": 41}, {"platformFeePercent": 61}, {"companyGstin": "ABC"}, {"companyName": ""}, {"referralReward": 0}, {"plusMax": None}):
            self.bad("/settings", self.start | wrong, 422)
        self.ok("POST", "/settings", self.start)

    # --- Reports

    def test_reports_agree_with_the_dashboard(self):
        self.finish()
        self.finish(time="12:00", items=[{"serviceId": "ac-service", "qty": 2}], expectedTotal=1471)
        for start, by in ((TODAY, "day"), (TODAY - timedelta(days=9), "week"), (TODAY - timedelta(days=70), "month")):
            t = self.ok("GET", f"/dashboard?start={start}&end={TODAY}")["totals"]
            income = self.report("income", start, by=by)
            table = income["tables"][0]
            whole = table["total"] or table["rows"][0]
            self.assertEqual(whole[1:], [t["jobs"], t["sales"], t["discounts"], t["gst"], t["workers"], t["income"], t["plus"], t["rewards"]], by)
            self.assertEqual((income["by"], len(income["buckets"])), (by, len(table["rows"])))
            rates, jobs = self.report("gst", start)["tables"]
            self.assertEqual((sum(r[3] for r in rates["rows"]), sum(r[4] for r in jobs["rows"]), len(jobs["rows"])), (t["gst"], t["gst"], t["jobs"]))
            areas = self.report("areas", start)["tables"][0]["rows"]
            self.assertEqual((sum(r[1] for r in areas), sum(r[4] for r in areas)), (t["jobs"], t["income"]))
            workers = self.report("workers", start)["tables"][0]["rows"]
            self.assertEqual(sum(r[3] for r in workers), t["workers"])
            kinds, people = self.report("customers", start)["tables"]
            self.assertEqual((sum(r[3] for r in kinds["rows"]), sum(r[5] for r in people["rows"])), (t["sales"], t["sales"]))
            groups, services = self.report("services", start)["tables"]
            self.assertEqual(sum(r[2] for r in groups["rows"]), sum(r[4] for r in services["rows"]))
            self.assertEqual(round(sum(r[3] for r in groups["rows"])), 100)

    def test_weeks_start_on_monday(self):
        rows = self.report("income", "2026-12-25", "2026-12-31", "week")["tables"][0]["rows"]
        self.assertEqual([r[0] for r in rows], ["25 Dec 2026 – 27 Dec 2026", "28 Dec 2026 – 31 Dec 2026"])
        self.assertEqual([b["key"] for b in self.report("income", "2026-12-25", "2026-12-31", "week")["buckets"]], ["2026-12-21", "2026-12-28"])
        self.assertEqual([r[0] for r in self.report("income", "2026-11-30", "2026-12-01", "month")["tables"][0]["rows"]], ["November 2026", "December 2026"])

    def test_gst_by_rate(self):
        before = {r[0]: r[3] for r in self.report("gst")["tables"][0]["rows"]}
        self.finish()
        self.set(gstPercent=5)
        self.finish(time="12:00", expectedTotal=680)
        after = {r[0]: r[3] for r in self.report("gst")["tables"][0]["rows"]}
        self.assertEqual((after[18] - before.get(18, 0), after[5] - before.get(5, 0)), (117, 32))

    def test_bookings_by_visit_day(self):
        before = len(self.report("bookings")["tables"][0]["rows"])
        code = self.book().json()["code"]  # its visit is tomorrow
        self.act(code, "cancel")
        self.assertEqual(len(self.report("bookings")["tables"][0]["rows"]), before)

    def test_which_reports(self):
        for name in NAMES:
            r = self.report(name)
            for t in r["tables"]:
                for row in [*t["rows"], *([t["total"]] if t["total"] else [])]:
                    self.assertEqual(len(row), len(t["columns"]), name)
        today = f"start={TODAY}&end={TODAY}"
        self.assertEqual(self.admin("GET", f"/reports/nothing?{today}").status_code, 404)
        self.assertEqual(self.admin("GET", f"/reports/income?{today}&by=year").status_code, 422)
        self.assertEqual(self.admin("GET", f"/reports/income?start={TODAY}&end=2035-01-01").status_code, 400)
        phone = self.client.get("/auth/me", headers=self.auth).json()["phone"]
        self.ok("POST", "/staff", {"phone": phone, "name": "Accountant", "areas": ["money"]})
        seen = [n for n in NAMES if self.admin("GET", f"/reports/{n}?{today}", auth=self.auth).status_code == 200]
        self.assertEqual(seen, NAMES[:5])
