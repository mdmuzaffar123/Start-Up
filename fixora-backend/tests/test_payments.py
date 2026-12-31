"""Payments, wallet, Plus, tips and referrals. Razorpay is faked: no real calls are made."""
import hashlib
import hmac
import json
from concurrent.futures import ThreadPoolExecutor
from unittest import mock

from fastapi import HTTPException

from tests.base import ApiTest
from tests.test_partner import WORKER

from sqlalchemy import func, select

from app.core.config import settings
from app.core.database import SessionLocal
from app.models.payment import Payment, WalletEntry
from app.models.user import User
from app.services import payments


class FakeRazorpay:
    def __init__(self):
        self.links, self.refunds, self.down = {}, [], False

    def pay(self, url):
        self.links[url.rsplit("/", 1)[1]]["status"] = "paid"

    def __call__(self, method, path, body=None):
        if self.down:
            raise HTTPException(502, "down")
        if (method, path) == ("POST", "/payment_links"):
            id = f"plink_{body['reference_id']}"
            self.links[id] = {"id": id, "short_url": f"https://rzp.io/{id}", "status": "created", "amount_paid": body["amount"], "payments": [{"payment_id": f"pay_{id}"}]}
            return self.links[id]
        if path.startswith("/payment_links/"):
            return self.links[path.rsplit("/", 1)[1]]
        if path.endswith("/refund"):
            self.refunds.append((path.split("/")[2], body["amount"]))
            return {}
        return {"amount_refunded": 0}


class PaymentTest(ApiTest):
    def pay(self, auth=None, **body):
        return self.client.post("/payments", json=body, headers=auth or self.auth)

    def check(self, ref, auth=None):
        return self.client.post(f"/payments/{ref}/check", headers=auth or self.auth)

    def razorpay(self):
        fake = FakeRazorpay()
        self.enterContext(mock.patch.multiple(settings, RAZORPAY_KEY_ID="rzp_test_x", RAZORPAY_KEY_SECRET="s", RAZORPAY_WEBHOOK_SECRET="hook"))
        self.enterContext(mock.patch.object(payments, "_razorpay", fake))
        return fake

    def booking(self, code):
        return next(b for b in self.listed() if b["code"] == code)

    def do_job(self, booked, collected=False):
        worker = self.login()
        go = lambda path, **body: self.client.post(f"/partner{path}", json=body, headers=worker)
        go("/register", **WORKER)
        go("/dev-approve")
        for action, body in [("accept", {}), ("set-off", {}), ("start", {"startCode": booked["startOtp"]}), ("complete", {"paymentCollected": collected})]:
            r = go(f"/jobs/{booked['code']}/{action}", **body)
            self.assertEqual(r.status_code, 200, r.text)
        return worker

    def top_up(self, amount, auth=None):
        self.assertEqual(self.pay_demo(auth, purpose="topup", amount=amount)["status"], "paid")

    # Bookings

    def test_pay_for_a_booking_on_razorpay(self):
        fake = self.razorpay()
        code = self.book(paymentMethod="online").json()["code"]
        p = self.pay(purpose="booking", bookingCode=code).json()
        self.assertEqual((p["status"], p["amount"]), ("created", 765))
        self.assertEqual(self.pay(purpose="booking", bookingCode=code).json()["ref"], p["ref"])  # no second page
        self.assertEqual(self.check(p["ref"]).json()["status"], "created")
        self.assertEqual(self.booking(code)["paymentStatus"], "due")
        fake.pay(p["url"])
        self.assertEqual(self.check(p["ref"]).json()["status"], "paid")
        self.assertEqual(self.booking(code)["paymentStatus"], "paid")
        self.assertEqual(self.pay(purpose="booking", bookingCode=code).status_code, 409)

        self.act(code, "cancel")
        self.assertEqual(self.booking(code)["paymentStatus"], "refunded")
        self.assertEqual([a for _, a in fake.refunds], [76500])
        self.act(code, "cancel")
        self.assertEqual(len(fake.refunds), 1)

    def test_paying_after_cancelling_is_refunded(self):
        fake = self.razorpay()
        code = self.book().json()["code"]
        p = self.pay(purpose="booking", bookingCode=code).json()
        self.act(code, "cancel")
        fake.pay(p["url"])
        self.assertEqual(self.check(p["ref"]).json()["status"], "refunded")
        self.assertEqual(len(fake.refunds), 1)

    def test_failed_refund_can_be_retried_by_an_admin(self):
        fake = self.razorpay()
        code = self.book().json()["code"]
        p = self.pay(purpose="booking", bookingCode=code).json()
        fake.pay(p["url"])
        self.check(p["ref"])
        fake.down = True
        self.assertEqual(self.act(code, "cancel").status_code, 200)
        self.assertEqual(self.check(p["ref"]).json()["status"], "refund_due")
        fake.down = False
        me = self.client.get("/auth/me", headers=self.auth).json()["phone"]
        self.assertEqual(self.client.post(f"/admin/api/refunds/{p['ref']}/retry", headers=self.auth).status_code, 403)
        with mock.patch.object(settings, "ADMIN_PHONES", me):
            self.assertIn(p["ref"], [r["ref"] for r in self.client.get("/admin/api", headers=self.auth).json()["refunds"]])
            self.assertEqual(self.client.post(f"/admin/api/refunds/{p['ref']}/retry", headers=self.auth).json()["status"], "refunded")

    def test_webhook_needs_razorpays_signature(self):
        fake = self.razorpay()
        code = self.book().json()["code"]
        p = self.pay(purpose="booking", bookingCode=code).json()
        fake.pay(p["url"])
        raw = json.dumps({"payload": {"payment_link": {"entity": {"id": p["url"].rsplit("/", 1)[1]}}}}).encode()
        send = lambda sig: self.client.post("/payments/razorpay-webhook", content=raw, headers={"X-Razorpay-Signature": sig}).status_code
        self.assertEqual(send("wrong"), 400)
        self.assertEqual(self.booking(code)["paymentStatus"], "due")
        self.assertEqual(send(hmac.new(b"hook", raw, hashlib.sha256).hexdigest()), 200)
        self.assertEqual(self.booking(code)["paymentStatus"], "paid")
        with mock.patch.object(settings, "RAZORPAY_WEBHOOK_SECRET", ""):
            self.assertEqual(send(hmac.new(b"", raw, hashlib.sha256).hexdigest()), 400)

    def test_only_my_payments_and_bookings(self):
        code = self.book().json()["code"]
        ref = self.pay(purpose="booking", bookingCode=code).json()["ref"]
        stranger = self.login()
        self.assertEqual(self.pay(stranger, purpose="booking", bookingCode=code).status_code, 404)
        self.assertEqual(self.check(ref, stranger).status_code, 404)

    def test_live_server_without_razorpay_has_no_online_payment(self):
        code = self.book().json()["code"]
        with mock.patch.object(settings, "ENV", "prod"):
            self.assertEqual(self.pay(purpose="booking", bookingCode=code).status_code, 503)

    # Wallet

    def test_wallet_booking_and_refund(self):
        self.assertEqual(self.book(paymentMethod="wallet").status_code, 400)
        self.assertEqual(self.listed(), [])
        self.top_up(1000)
        b = self.book(paymentMethod="wallet").json()
        self.assertEqual((b["paymentStatus"], self.account()["wallet"]), ("paid", 235))
        self.act(b["code"], "cancel")
        a = self.account()
        self.assertEqual((a["wallet"], [e["amount"] for e in a["entries"]]), (1000, [765, -765, 1000]))

    def test_wallet_cannot_be_overspent(self):
        self.top_up(1000)
        codes = [self.book(time=t).json()["code"] for t in ("09:00", "10:00", "11:00", "12:00")]
        with ThreadPoolExecutor(4) as pool:
            rs = list(pool.map(lambda c: self.pay(purpose="booking", bookingCode=c, method="wallet").status_code, codes))
        self.assertEqual(sorted(rs), [201, 400, 400, 400])
        self.assertEqual(self.account()["wallet"], 235)

    def test_one_booking_is_paid_once(self):
        self.top_up(5000)
        code = self.book().json()["code"]
        with ThreadPoolExecutor(4) as pool:
            rs = list(pool.map(lambda _: self.pay(purpose="booking", bookingCode=code, method="wallet").status_code, range(4)))
        self.assertEqual(sorted(rs), [201, 409, 409, 409])
        self.assertEqual(self.account()["wallet"], 5000 - 765)

    def test_money_counts_once_however_often_we_check(self):
        fake = self.razorpay()
        p = self.pay(purpose="topup", amount=500).json()
        fake.pay(p["url"])
        with ThreadPoolExecutor(4) as pool:
            list(pool.map(lambda _: self.check(p["ref"]), range(4)))
        self.assertEqual(self.account()["wallet"], 500)

    def test_top_up_limits(self):
        for bad in [dict(amount=5), dict(amount=10_001), {}]:
            self.assertIn(self.pay(purpose="topup", **bad).status_code, (400, 422))
        self.assertEqual(self.pay(purpose="topup", amount=100, method="wallet").status_code, 400)
        self.top_up(9000)
        self.assertEqual(self.pay(purpose="topup", amount=1001).status_code, 400)

    def test_balances_match_the_history(self):
        with SessionLocal() as db:
            for user_id, balance in db.execute(select(User.id, User.wallet)):
                self.assertEqual(db.scalar(select(func.coalesce(func.sum(WalletEntry.amount), 0)).where(WalletEntry.user_id == user_id)), balance)
            self.assertEqual(db.scalar(select(func.count()).select_from(User).where(User.wallet < 0)), 0)

    # After the job

    def test_paid_online_then_done(self):
        b = self.book(paymentMethod="online").json()
        self.pay_demo(purpose="booking", bookingCode=b["code"])
        worker = self.do_job(b, collected=True)  # the worker says cash too: it was already paid
        self.assertEqual(self.booking(b["code"])["paymentStatus"], "paid")
        self.assertEqual(self.account()["wallet"], 25)
        self.assertEqual(self.pay(purpose="tip", bookingCode=b["code"], amount=600).status_code, 400)
        self.assertEqual(self.pay_demo(purpose="tip", bookingCode=b["code"], amount=50)["status"], "paid")
        self.assertEqual(self.pay(purpose="tip", bookingCode=b["code"], amount=50).status_code, 409)
        e = self.client.get("/partner/earnings", headers=worker).json()
        self.assertEqual((e["allTime"], e["collected"], e["owedToFixora"]), (541, 0, -541))
        self.assertIn("You got a ₹50 tip", self.notes(worker))
        self.assertLessEqual({"Job complete", "₹765 paid"}, set(self.notes()))

    def test_no_tip_before_the_job_is_done(self):
        code = self.book().json()["code"]
        self.assertEqual(self.pay(purpose="tip", bookingCode=code, amount=50).status_code, 409)

    # Plus

    def test_plus_changes_the_price(self):
        self.assertIsNone(self.account()["plusUntil"])
        self.assertEqual(self.pay_demo(purpose="plus", plan="3m")["amount"], 179)
        first = self.account()["plusUntil"]
        self.assertEqual(self.book().status_code, 409)  # still the old price
        b = self.book(expectedTotal=636).json()
        self.assertEqual((b["visitFee"], b["discount"], b["total"]), (0, 60, 636))
        self.pay_demo(purpose="plus", plan="12m")
        self.assertGreater(self.account()["plusUntil"], first)

    # Referrals

    def test_both_are_rewarded_once(self):
        friend = self.login()
        code = self.account(friend)["referral"]["code"]
        enter = lambda c, auth=None: self.client.post("/account/referral", json={"code": c}, headers=auth or self.auth)
        self.assertEqual(enter(code, friend).status_code, 400)
        self.assertEqual(enter("NOPE99").status_code, 400)
        self.assertFalse(enter(code.lower()).json()["referral"]["canEnterCode"])
        self.assertEqual(enter(code).status_code, 400)
        self.assertEqual(enter(self.account()["referral"]["code"], friend).status_code, 400)  # not each other
        self.do_job(self.book().json())
        self.do_job(self.book().json())
        self.assertEqual((self.account()["wallet"], self.account(friend)["wallet"]), (150, 150))
        r = self.account(friend)["referral"]
        self.assertEqual((r["joined"], r["earned"]), (1, 150))
        self.assertEqual(enter(code, self.login()).status_code, 200)
