"""App configuration, loaded from environment / a .env file."""
import re
from typing import Literal

from pydantic import field_validator, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore", hide_input_in_errors=True, str_strip_whitespace=True)

    APP_NAME: str = "Fixora API"
    ENV: Literal["dev", "prod"] = "dev"

    # SQLite by default (no setup). Swap for Postgres in production via .env.
    DATABASE_URL: str = "sqlite:///./fixora.db"

    JWT_SECRET: str = "change-me-in-production"
    JWT_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    OTP_EXPIRE_MINUTES: int = 5

    # SMS login codes (Twilio Verify). Leave all three empty to go without.
    TWILIO_ACCOUNT_SID: str = ""
    TWILIO_AUTH_TOKEN: str = ""
    TWILIO_VERIFY_SID: str = ""
    SMS_DAILY_LIMIT: int = 100  # SMS and WhatsApp codes for the whole app, so a flood can't run up a bill

    # WhatsApp login codes (Meta Cloud API). Used before SMS. Leave both empty to go without.
    WHATSAPP_TOKEN: str = ""
    WHATSAPP_PHONE_ID: str = ""  # Meta's "Phone number ID", not the phone number
    WHATSAPP_TEMPLATE: str = "fixora_login_code"

    # Login codes by email (Brevo). Leave both empty to go without.
    BREVO_API_KEY: str = ""
    EMAIL_FROM: str = ""  # a sender address you have confirmed at Brevo
    EMAIL_DAILY_LIMIT: int = 250  # Brevo's free plan stops at 300

    # Continue with Google. Leave both empty to go without.
    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""

    # Accounts for showing the app to others: these numbers get no SMS and log in with DEMO_CODE.
    DEMO_PHONES: str = ""  # comma-separated, like +916000000001
    DEMO_CODE: str = ""

    # Online payments (Razorpay). Test keys (rzp_test_...) are free and move no real money.
    RAZORPAY_KEY_ID: str = ""
    RAZORPAY_KEY_SECRET: str = ""
    RAZORPAY_WEBHOOK_SECRET: str = ""

    GIFT_CARDS: bool = False  # sell gift cards for real money; always on while payments are only pretend or test ones

    # The owners: who may do everything on the admin website. Comma-separated.
    ADMIN_PHONES: str = ""
    ADMIN_EMAILS: str = ""  # codes by email are free, so a live server needs no SMS for the owner

    PUBLIC_URL: str = ""  # this server's address, if it can't work it out itself
    RENDER_EXTERNAL_URL: str = ""  # set by Render

    CORS_ORIGINS: str = "*"  # comma-separated list, or "*" for all

    @field_validator(
        "DATABASE_URL", "BREVO_API_KEY", "TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN", "TWILIO_VERIFY_SID", "WHATSAPP_TOKEN", "WHATSAPP_PHONE_ID",
        "GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET", "RAZORPAY_KEY_ID", "RAZORPAY_KEY_SECRET", "RAZORPAY_WEBHOOK_SECRET",
    )
    @classmethod
    def _no_spaces(cls, key: str) -> str:
        """Copying a long key often adds a space or line break, and it would then fail only when it is used."""
        return "".join(key.split())

    @field_validator("DATABASE_URL")
    @classmethod
    def _name_driver(cls, url: str) -> str:
        """Hosts hand out postgres:// or postgresql:// addresses; SQLAlchemy needs the driver named."""
        for prefix in ("postgres://", "postgresql://"):
            if url.startswith(prefix):
                return "postgresql+pg8000://" + url.removeprefix(prefix)
        return url

    @model_validator(mode="after")
    def _refuse_unsafe_prod(self):
        """The defaults are public. A live server using them could be logged into as anyone."""
        if self.ENV == "prod":
            if len(self.JWT_SECRET) < 32 or self.JWT_SECRET.startswith("change-me"):
                raise ValueError("ENV=prod needs JWT_SECRET set to a random value of 32 characters or more")
            if not self.DATABASE_URL.startswith("postgresql"):
                raise ValueError("ENV=prod needs DATABASE_URL set to a PostgreSQL database")
        return self

    @model_validator(mode="after")
    def _refuse_half_set(self):
        for name, values in {
            "TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_VERIFY_SID": (self.TWILIO_ACCOUNT_SID, self.TWILIO_AUTH_TOKEN, self.TWILIO_VERIFY_SID),
            "WHATSAPP_TOKEN and WHATSAPP_PHONE_ID": (self.WHATSAPP_TOKEN, self.WHATSAPP_PHONE_ID),
            "BREVO_API_KEY and EMAIL_FROM": (self.BREVO_API_KEY, self.EMAIL_FROM),
            "GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET": (self.GOOGLE_CLIENT_ID, self.GOOGLE_CLIENT_SECRET),
            "RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET": (self.RAZORPAY_KEY_ID, self.RAZORPAY_KEY_SECRET),
        }.items():
            if any(values) and not all(values):
                raise ValueError(f"Set {name} together, or leave them all empty")
        if self.WHATSAPP_PHONE_ID and not re.fullmatch(r"\d+", self.WHATSAPP_PHONE_ID):
            raise ValueError("WHATSAPP_PHONE_ID is only digits: copy the Phone number ID from Meta's API Setup page")
        if self.demo_phones and not re.fullmatch(r"\d{6}", self.DEMO_CODE):
            raise ValueError("DEMO_PHONES needs DEMO_CODE set to 6 digits")
        if self.demo_phones & self.admin_phones:
            raise ValueError("An admin's number can't be in DEMO_PHONES: many people know that code")
        return self

    @property
    def demo_phones(self) -> set[str]:
        return {p.strip() for p in self.DEMO_PHONES.split(",") if p.strip()}

    @property
    def admin_phones(self) -> set[str]:
        return {p.strip() for p in self.ADMIN_PHONES.split(",") if p.strip()}

    @property
    def admin_emails(self) -> set[str]:
        return {e.strip().lower() for e in self.ADMIN_EMAILS.split(",") if e.strip()}


settings = Settings()
