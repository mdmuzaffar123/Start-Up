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
| POST | `/bookings/{code}/dev-advance` | `ENV=dev` only: move the job to its next status |

All `/bookings` endpoints need `Authorization: Bearer <token>`. No payment gateway is connected,
so `paymentStatus` is always `due`.

## Tests
```bash
python -m unittest      # uses a temporary database, not your fixora.db
```

## Project layout
```
app/
  main.py              FastAPI app, CORS, startup (create tables + seed)
  core/                config (.env), database engine, security (JWT, OTP)
  models/              SQLAlchemy tables (User, OtpCode, Category, Service, Booking)
  schemas/             Pydantic request/response shapes
  api/
    deps.py            get_db, get_current_user
    routes/            health, auth, catalog, bookings
  services/            pricing and bookable slots (mirrored in the app)
  db/seed.py           Seed catalog (matches the app's mock data)
```

## Switch to PostgreSQL (later)
1. Uncomment `psycopg[binary]` in `requirements.txt` and `pip install -r requirements.txt`.
2. Set `DATABASE_URL=postgresql+psycopg://user:pass@host:5432/fixora` in `.env`.
3. (Recommended) add Alembic for migrations instead of auto `create_all`.

## Next up
Partner app API, payments (Razorpay), wallet, ratings, live tracking (WebSockets), FCM push.
SMS: wire a provider (MSG91 / Twilio) where the `TODO` is in `app/api/routes/auth.py`.
