# Fixora API — Backend

The backend for the Fixora home-services app, built with **FastAPI** (Python) +
**SQLAlchemy** + **PostgreSQL** (SQLite for local dev, zero setup).

## Prerequisites
- **Python 3.11+**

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

The first run auto-creates the SQLite database `fixora.db` and seeds the catalog.

## Endpoints so far
| Method | Path | What |
| --- | --- | --- |
| GET | `/health` | Health check |
| POST | `/auth/request-otp` | Send an OTP to a phone (dev: returns the code) |
| POST | `/auth/verify-otp` | Verify OTP → returns a JWT + user |
| GET | `/auth/me` | Current user (needs `Authorization: Bearer <token>`) |
| GET | `/catalog/categories` | All service categories |
| GET | `/catalog/services?category=cleaning` | Services (optionally by category) |
| GET | `/catalog/services/{service_id}` | One service |
| POST | `/bookings` | Book a visit (the server works out the price) |
| GET | `/bookings` | My bookings |
| GET | `/bookings/{code}` | One of my bookings |
| POST | `/bookings/{code}/reschedule` | Move it (until the professional sets off) |
| POST | `/bookings/{code}/cancel` | Cancel it (until the professional sets off) |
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
| GET | `/partner/earnings` | Earnings, and what is owed to Fixora |
| POST | `/partner/dev-approve` | `ENV=dev` only: approve my own registration |

Everything except health, catalog and OTP needs `Authorization: Bearer <token>`. No payment
gateway is connected: `paymentStatus` is `due` until the worker says the customer paid (`collected`).

## Approving workers
Until there is an admin panel, review registrations from this folder. Check the person's ID first.
```bash
python -m app.admin list
python -m app.admin approve +919876543210
python -m app.admin reject  +919876543210
```

## Tests
```bash
python -m unittest      # uses a temporary database, not your fixora.db
```

## Project layout
```
app/
  main.py              FastAPI app, CORS, startup (create tables + seed)
  core/                config (.env), database engine, security (JWT, OTP)
  models/              SQLAlchemy tables (User, OtpCode, Address, Partner, Booking, Category, Service)
  schemas/             Pydantic request/response shapes
  api/
    deps.py            get_db, get_current_user
    routes/            health, auth, catalog, bookings, addresses, partner
  services/            pricing, bookable slots (both mirrored in the app), job status changes
  admin.py             approve or reject workers from the command line
  db/seed.py           Seed catalog (matches the app's mock data)
```

## Switch to PostgreSQL (later)
1. Uncomment `psycopg[binary]` in `requirements.txt` and `pip install -r requirements.txt`.
2. Set `DATABASE_URL=postgresql+psycopg://user:pass@host:5432/fixora` in `.env`.
3. (Recommended) add Alembic for migrations instead of auto `create_all`.

## Next up
Payments (Razorpay), wallet, ratings, live tracking (WebSockets), FCM push.
SMS: wire a provider (MSG91 / Twilio) where the `TODO` is in `app/api/routes/auth.py`.
