# Fixora API — Backend

The backend for the Fixora home-services app, built with **FastAPI** (Python) +
**SQLAlchemy** + **PostgreSQL** (SQLite for local dev, zero setup).

## Prerequisites
- **Python 3.12+**

## Setup & run

```bash
# 1. Create & activate a virtual environment
python -m venv .venv
#   Windows (PowerShell):  .venv\Scripts\Activate.ps1
#   Windows (Git Bash):    source .venv/Scripts/activate
#   macOS / Linux:         source .venv/bin/activate

# 2. Install dependencies
pip install -r requirements.txt

# 3. Configure environment
cp .env.example .env      # Windows: copy .env.example .env

# 4. Run the dev server
# (--host 0.0.0.0 lets a phone on the same Wi-Fi reach it)
uvicorn app.main:app --reload --host 0.0.0.0 --port 8000
```

Then open:
- **API:** http://localhost:8000
- **Interactive docs (try every endpoint):** http://localhost:8000/docs

The first run creates the SQLite database `fixora.db` and seeds the catalog.

## Endpoints so far
| Method | Path | What |
| --- | --- | --- |
| GET | `/health` | Health check |
| GET | `/auth/methods` | Which logins this server offers besides phone |
| POST | `/auth/request-otp` | Send an OTP to a phone or email (dev: returns the code) |
| POST | `/auth/verify-otp` | Verify OTP → returns a JWT + user |
| POST | `/auth/link` | Add a phone number or email to my account |
| POST | `/auth/social/start`, `/auth/social/finish` | Continue with Google or Apple |
| GET | `/auth/me` | Current user (needs `Authorization: Bearer <token>`) |
| GET | `/catalog/categories` | All service categories |
| GET | `/catalog/services?category=cleaning` | Services (optionally by category) |
| GET | `/catalog/services/{service_id}` | One service |
| POST | `/bookings` | Book a visit (the server works out the price) |
| GET | `/bookings` | My bookings |
| GET | `/bookings/{code}` | One of my bookings |
| POST | `/bookings/{code}/reschedule` | Move it (until the professional sets off) |
| POST | `/bookings/{code}/cancel` | Cancel it (until the professional sets off); refunds it if paid |
| POST | `/bookings/{code}/rate` | Rate a completed job |
| PATCH | `/auth/me` | Change my name and email |
| GET, POST | `/addresses` | My saved addresses; add one |
| POST | `/addresses/{id}/default` | Use this address for visits |
| DELETE | `/addresses/{id}` | Remove an address |
| GET | `/partner/me` | My professional account, or `null` |
| POST | `/partner/register` | Register as a professional (starts as `pending`) |
| POST | `/partner/online` | Go online or offline |
| GET | `/partner/jobs` | Open jobs I can take, and my jobs |
| POST | `/partner/jobs/{code}/accept` | Take a job (only one worker can) |
| POST | `/partner/jobs/{code}/release` | Give it back before setting off |
| POST | `/partner/jobs/{code}/set-off` | On the way (on the day of the visit; any day in dev) |
| POST | `/partner/jobs/{code}/start` | Start, with the customer's 4-digit code |
| POST | `/partner/jobs/{code}/complete` | Finish, and say whether the customer paid |
| POST | `/partner/jobs/{code}/rate-customer` | After the job, give the customer 1–5 stars |
| POST | `/partner/location` | Share my position (used for distance, and shown to a customer while I'm on the way) |
| GET | `/partner/earnings` | Earnings, and what is owed to Fixora |
| PATCH | `/partner/me` | Change my experience, pincode, or how far I travel for a job |
| POST | `/partner/bank` | Save my bank account or UPI ID, PAN and GST (only the last digits are ever sent back) |
| POST | `/partner/training` | Mark a lesson as done |
| POST | `/partner/helpers` | Add someone I bring along; our team checks them |
| DELETE | `/partner/helpers/{id}` | Remove them |
| POST | `/partner/dev-approve` | `ENV=dev` only: approve my own registration |
| POST | `/payments` | Pay for a booking, tip, wallet top-up, gift card or Plus, online or from the wallet. Professionals pay Fixora's share with `settle` |
| POST | `/payments/{ref}/check` | Ask Razorpay whether a payment went through |
| POST | `/payments/razorpay-webhook` | Razorpay tells us about a payment |
| GET | `/account` | Wallet, Plus membership, referral code, unread count, my rating |
| PATCH | `/account/settings` | Ways I don't want offers |
| GET | `/account/data` | A copy of everything held about me |
| POST | `/account/delete` | Delete my account; bookings and payments stay without my name |
| GET | `/gift-cards` | Gift cards I bought |
| POST | `/gift-cards/redeem` | Put a gift card's money in my wallet |
| POST | `/account/referral` | Enter a friend's code |
| GET | `/notifications` | My notifications |
| POST | `/notifications/read` | Mark them read |
| GET, POST | `/support` | My support requests; send one |
| POST | `/assistant` | Ask the assistant; works logged out too |
| POST | `/visits` | Count that the app was opened today; works logged out too |
| GET | `/home` | What the app's home page shows now |
| GET | `/rules` | The fees, GST and business details, for the app's bill and invoices |
| GET | `/coupons` | The offers I can use; logged out, all that are shown |
| GET | `/coupons/{code}` | Check a code I typed, or say why it doesn't work |
| GET | `/photos/{id}.jpg` | A photo uploaded on the admin website |
| | `/admin/api/…` | For the [admin website](../fixora-admin/README.md): owners (`ADMIN_PHONES`), and staff for the areas an owner gave them |
| GET | `/admin` | The older, simple admin page |

Everything except health, catalog, logging in, the assistant and the webhook needs `Authorization: Bearer <token>`.

`paymentStatus` is `due`, `paid` (online or wallet), `collected` (the worker took the money) or `refunded`.
The server never takes the app's word that an online payment worked: it always asks Razorpay.

## Free accounts
Development needs none of these. Put the values in `.env` on your computer, or under **Environment** in
the Render dashboard. Never commit them.

**SMS codes: Twilio.** The [trial](https://www.twilio.com/docs/usage/trials) is free and needs no card, but it
lasts 30 days and only texts up to 5 numbers you have verified with Twilio. After that, each SMS costs money.
Create a **Verify** service, then set `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_VERIFY_SID`.
`SMS_DAILY_LIMIT` (100) caps what the whole app can send in a day, WhatsApp included.

**WhatsApp codes: Meta.** Cheaper than SMS, and free for a few test numbers. See [WhatsApp login codes](#whatsapp-login-codes).

**Email codes and Google login.** See [Email and Google login](#email-and-google-login).

**Payments: Razorpay.** [Test mode](https://razorpay.com/docs/payments/dashboard/test-live-modes) is free, needs no
KYC and moves no real money. Generate test keys and set `RAZORPAY_KEY_ID` (`rzp_test_...`) and
`RAZORPAY_KEY_SECRET`. On the payment page, use the UPI ID `success@razorpay` to pay or `failure@razorpay` to fail.
Optional: add a webhook for `payment_link.paid` pointing to `https://<your-service>.onrender.com/payments/razorpay-webhook`
and set its secret as `RAZORPAY_WEBHOOK_SECRET`, so a payment counts even if the customer closes the app.

**Showing the live app to people, with no SMS.** Set `DEMO_PHONES=+916000000001,+916000000002` and a private 6-digit
`DEMO_CODE`. Those numbers log in with that code. Use numbers that aren't real customers', and empty both when done.

**Before taking real money:** Razorpay's live mode needs KYC and charges per payment. Also get legal advice on the
wallet top-up, because holding customers' money may need RBI approval.

## WhatsApp login codes
With these keys, codes go to WhatsApp first. If WhatsApp refuses and Twilio is set up, the code goes by SMS, and people
can also tap **Get it by SMS instead**. Without Twilio, someone who doesn't use WhatsApp can't log in to a live server.

1. **Create the app.** Sign in at [developers.facebook.com/apps](https://developers.facebook.com/apps) with a Facebook
   account and click **Create App**. Choose **Connect with customers through WhatsApp**, and create a business portfolio if asked.
2. **Open API Setup** and click **Generate access token**. Meta gives you a test phone number to send from.
3. **Add your own number** as a **To** number and confirm it. A test number can only message the numbers you add here.
4. **Copy two values into `.env`**, then restart the server:
   ```
   WHATSAPP_TOKEN=<the access token>
   WHATSAPP_PHONE_ID=<the "Phone number ID", which is not the phone number>
   ```
5. **Create the login message** with the *WhatsApp Business Account ID* from the same page, then send yourself a test:
   ```bash
   python -m app.whatsapp create <WhatsApp Business Account ID>
   python -m app.whatsapp test +919876543210
   ```
   Meta may need some time to approve the message first. If Meta refuses either step, the command shows its reason.

The first token stops working quickly. For a live server, make a longer one: **Business Settings → System users → Add**, give it
the app and the WhatsApp account, and generate a token with `whatsapp_business_messaging`, `whatsapp_business_management`
and `business_management`. If it has an end date, replace it before then.

To message everyone, add a real phone number in Meta, one that isn't already used in the WhatsApp app, and a payment
method. Meta then [charges for each delivered code](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing).

## Email and Google login
In development both work without keys: the app shows the email code, and the Google and Apple buttons open a test page
marked as a test. A live server shows a button only when it really works.

**Email codes: Brevo**
1. Make a free account at [brevo.com](https://www.brevo.com), then add and confirm a sender address.
2. Create an API key in its settings.
3. Set `BREVO_API_KEY` and `EMAIL_FROM` (the confirmed address), then restart. `EMAIL_DAILY_LIMIT` (250) keeps the app
   under the free plan's 300 emails a day.

**Google.** Put the server online first: Google won't send people back to a home network address.
1. In the [Google Cloud console](https://console.cloud.google.com/apis/credentials), create a project and an **OAuth client ID** of type **Web application**.
2. Add this authorised redirect URI, with your own server's address: `https://<your-service>.onrender.com/auth/google/callback`
3. Set `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.

The live server sends people back to `fixora://`, which only an installed build of the app opens. Expo Go can't.

**Apple** isn't built beyond the test page. It needs Apple's paid developer account.

An account made by email or Google adds a phone number the first time it books, so the professional can call.

## Assistant
Set rules in `app/services/assistant.py`, not a paid AI service. It understands common questions in English, Hindi and
Hinglish, answers from the person's live bookings and payments, and can move or cancel a booking after asking. It
offers to send anything else to the support team.

## Admin website
[`fixora-admin`](../fixora-admin/README.md) shows income, bookings, customers and workers, and is where you approve workers,
answer support requests, record payments, see reports, add staff, and change fees, services, prices, photos, offers and the app's home page.
Uploaded photos are kept in the database. Set `ADMIN_PHONES` to your number, like `+919876543210`, and restart to use it: those numbers are the owners.
Each change is saved in `admin_log` with who made it and when. The older, simple page at `/admin` still works too.

`python -m app.demo` runs a separate practice server on port 8020 with a year of made-up data, in `demo.db`. It never opens your
own database. `npm run demo` in `fixora-admin` starts it for you.

**Paying workers:** when customers pay online, the website lists what each worker is owed and where to send it. Send it from
your bank or UPI app, then enter the reference and save it. Fixora doesn't send the money itself.

### From the command line
```bash
python -m app.admin list
python -m app.admin approve +919876543210
python -m app.admin reject  +919876543210
```
Check the person's ID before approving them.

## Tests
```bash
python -m unittest      # uses a temporary database, not your fixora.db
```

## Project layout
```
app/
  main.py              FastAPI app, CORS, startup (migrate + seed)
  core/                config (.env), database engine, security (JWT, OTP)
  models/              SQLAlchemy tables
  schemas/             Pydantic request/response shapes
  api/
    deps.py            get_db, get_current_user
    access.py          who may use which part of the admin website
    routes/            health, auth, catalog, bookings, addresses, partner, partner_profile, payments, account, assistant, visits,
                       photos, coupons, home and rules (the app's side and the admin website's), admin, crm, admin_catalog, reports
                       and staff (admin website)
  services/            pricing and bookable slots (both mirrored in the app), job status changes,
                       payments, wallet, login (SMS, WhatsApp, email, Google), the assistant, distances, notifications,
                       the dashboard's numbers, reports, the log of admin changes
  admin.py             approve or reject workers from the command line
  demo.py              the practice server with made-up data
  db/                  run migrations, seed the catalog (matches the app's mock data)
migrations/            database changes, in order
```

## Changing the database
Tables are created and changed by migrations in `migrations/versions`, which run each time the
server starts. After changing a model, make a migration and read it before committing:
```bash
alembic revision --autogenerate -m "Add tips to bookings"
```
A new column on an existing table needs a `server_default`, or it fails on a database with rows in it.

To run the tests on PostgreSQL too, set `TEST_DATABASE_URL` to an **empty, throwaway** database.

## Put it online with Render
[`render.yaml`](../render.yaml) describes the server and the PostgreSQL database.

1. Merge the code into `main`.
2. In the [Render dashboard](https://dashboard.render.com), choose **New → Blueprint** and pick this repository.
3. Check the plans it lists, then apply. Render makes the `JWT_SECRET` and connects the database itself.
4. Open `https://<your-service>.onrender.com/health`. It should say `"status": "ok"`.
5. Point the app at it: set `EXPO_PUBLIC_API_URL=https://<your-service>.onrender.com` in `fixora-app/.env`
   and restart Expo.

After that, every push to `main` that changes this folder goes live.

**Nobody can log in on the live server until you connect WhatsApp, SMS, email or Google, or set up demo numbers** (see
[Free accounts](#free-accounts)). It never shows codes the way development does. Don't set `ENV=dev` there to get around that: anyone could then log in as any number.

| | Free (in `render.yaml` now) | Smallest paid |
| --- | --- | --- |
| Server | Sleeps after 15 idle minutes; waking takes about a minute | `0.5c-512mb`, $7/month, always on |
| Database | Stops after 30 days, deleted 14 days later, no backups | `0.1c-256mb`, $6/month plus storage |

Change `plan:` in `render.yaml` to switch. Prices are from Render's site in December 2026.

### Approving workers on the live server
Use the [admin website](#admin-website). It needs WhatsApp or SMS login to be connected, because an admin number can't be a demo number.
Without them, run the `app.admin` commands from your computer:

1. In the dashboard, open the database's network settings and allow your current IP address only.
2. Copy its **External Database URL** and use it for one terminal session. Don't save it in a file.
   ```powershell
   $env:DATABASE_URL = "<external database URL>"
   python -m app.admin list
   ```
3. Close the terminal and remove your IP address again.

## Not built yet
Push notifications and sharing location with the app closed (both need a store build instead of Expo Go), paying
workers automatically, storing profile photos.
