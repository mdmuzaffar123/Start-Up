"""Gift cards, offer settings, a copy of your data, deleting an account, and ratings of customers."""
import unittest
from unittest import mock

from tests.base import ApiTest

from app.core.config import settings
from app.db.seed import CATEGORIES, SERVICES


class ExtrasTest(ApiTest):
    def post(self, path, auth=None, **body):
        return self.client.post(path, json=body, headers=auth or self.auth)

    def cards(self, auth=None):
        return self.client.get("/gift-cards", headers=auth or self.auth).json()

    # --- Catalog

    def test_every_category_has_services(self):
        live = self.client.get("/catalog/services").json()
        self.assertEqual({s["categorySlug"] for s in live}, {c[0] for c in CATEGORIES})
        self.assertEqual({s["id"] for s in live}, {s["id"] for s in SERVICES})

    # --- Gift cards

    def test_gift_card(self):
        body = {"purpose": "gift", "amount": 500, "design": "birthday", "message": " Happy birthday! "}
        self.post("/payments", **body)
        self.assertEqual(self.cards(), [])  # not paid yet
        self.assertEqual(self.pay_demo(**body)["status"], "paid")
        self.assertEqual(self.pay_demo(**body)["status"], "paid")  # a second one, not the same again
        cards = self.cards()
        self.assertEqual([(c["amount"], c["design"], c["message"], c["status"]) for c in cards], [(500, "birthday", "Happy birthday!", "ready")] * 2)
        self.assertNotEqual(cards[0]["code"], cards[1]["code"])

        friend = self.login()
        code = cards[0]["code"]
        typed = f" {code[:4]}-{code[4:8]} {code[8:]}".lower()
        self.assertEqual(self.post("/gift-cards/redeem", friend, code=typed).json(), {"amount": 500})
        self.assertEqual(self.account(friend)["wallet"], 500)
        for who in (friend, self.auth):
            self.assertEqual(self.post("/gift-cards/redeem", who, code=code).status_code, 409)
        self.assertEqual([c["status"] for c in self.cards()], ["redeemed", "ready"])
        self.assertIn("Your gift card was used", self.notes())
        self.assertEqual(self.cards(friend), [])

    def test_gift_card_limits(self):
        for change in ({"amount": 50}, {"amount": 6000}, {"amount": None}, {"method": "wallet"}):
            r = self.post("/payments", **{"purpose": "gift", "amount": 500} | change)
            self.assertEqual(r.status_code, 400, change)
        self.assertEqual(self.post("/gift-cards/redeem", code="AAAABBBBCCCC").status_code, 400)
        self.pay_demo(purpose="gift", amount=5000)
        self.pay_demo(purpose="topup", amount=6000)
        self.assertIn("can hold up to", self.post("/gift-cards/redeem", code=self.cards()[0]["code"]).json()["detail"])
        self.assertEqual(self.cards()[0]["status"], "ready")

    def test_unpaid_card_is_worthless(self):
        self.post("/payments", purpose="gift", amount=500)
        from app.core.database import SessionLocal
        from app.models.gift import GiftCard
        with SessionLocal() as db:
            code = db.query(GiftCard).order_by(GiftCard.id.desc()).first().code
        self.assertEqual(self.post("/gift-cards/redeem", code=code).status_code, 400)

    def test_off_with_real_money_until_turned_on(self):
        self.assertTrue(self.account()["giftCards"])
        with mock.patch.object(settings, "RAZORPAY_KEY_ID", "rzp_live_x"):
            self.assertFalse(self.account()["giftCards"])
            self.assertEqual(self.post("/payments", purpose="gift", amount=500).status_code, 400)
            with mock.patch.object(settings, "GIFT_CARDS", True):
                self.assertTrue(self.account()["giftCards"])

    # --- Settings and data

    def test_settings(self):
        self.assertEqual(self.account()["offersOff"], [])
        r = self.client.patch("/account/settings", json={"offersOff": ["sms", "calls", "sms"]}, headers=self.auth)
        self.assertEqual(r.json()["offersOff"], ["calls", "sms"])
        self.assertEqual(self.account()["offersOff"], ["calls", "sms"])
        self.assertEqual(self.client.patch("/account/settings", json={"offersOff": ["fax"]}, headers=self.auth).status_code, 422)

    def test_my_data(self):
        code = self.book().json()["code"]
        stranger = self.login()
        self.book(stranger)
        data = self.client.get("/account/data", headers=self.auth).json()
        self.assertEqual([b["code"] for b in data["bookings"]], [code])
        self.assertEqual(data["bookings"][0]["services"], ["1 x AC service & gas refill"])
        self.assertEqual(len(data["addresses"]), 1)

    # --- Deleting an account

    def test_delete_account(self):
        me = self.client.get("/auth/me", headers=self.auth).json()
        code = self.book().json()["code"]
        self.assertEqual(self.post("/account/delete").status_code, 422)
        self.assertIn("booking coming up", self.post("/account/delete", confirm=True).json()["detail"])
        self.act(code, "cancel")
        self.pay_demo(purpose="topup", amount=100)
        self.assertEqual(self.post("/account/delete", confirm=True).status_code, 204)
        self.assertEqual(self.client.get("/auth/me", headers=self.auth).status_code, 401)

        from app.core.database import SessionLocal
        from app.models.booking import Booking
        from app.models.user import User
        with SessionLocal() as db:
            gone, booking = db.get(User, me["id"]), db.query(Booking).filter_by(code=code).one()
            self.assertEqual((gone.phone, gone.name, gone.wallet), (None, "", 0))
            self.assertEqual((booking.contact_name, booking.phone, booking.address, booking.total), ("Deleted", "", "", 765))

    def test_professional_cant_delete_alone(self):
        self.worker(self.auth)
        self.assertIn("ask our team", self.post("/account/delete", confirm=True).json()["detail"])

    # --- Customer ratings

    def worker(self, auth):
        self.post("/partner/register", auth, name="Rohit Kumar", trades=["ac"], experienceYears=5, pincode="201309", aadhaarLast4="1234", consent=True)
        self.post("/partner/dev-approve", auth)
        return auth

    def test_rating_a_customer(self):
        pro = self.worker(self.login())
        code = self.book().json()["code"]
        job = f"/partner/jobs/{code}"
        self.post(f"{job}/accept", pro)
        self.assertEqual(self.post(f"{job}/rate-customer", pro, rating=4).status_code, 409)  # not done yet
        self.post(f"{job}/set-off", pro)
        self.post(f"{job}/start", pro, startCode=self.listed()[0]["startOtp"])
        self.post(f"{job}/complete", pro, paymentCollected=True)
        self.assertEqual(self.post(f"{job}/rate-customer", self.worker(self.login()), rating=1).status_code, 404)
        self.assertEqual(self.post(f"{job}/rate-customer", pro, rating=6).status_code, 422)
        self.assertEqual(self.post(f"{job}/rate-customer", pro, rating=4).json()["customerRating"], 4)
        self.assertEqual(self.post(f"{job}/rate-customer", pro, rating=1).status_code, 409)
        a = self.account()
        self.assertEqual((a["customerRating"], a["customerRatings"]), (4.0, 1))


if __name__ == "__main__":
    unittest.main()
