"""App configuration, loaded from environment / a .env file."""
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    APP_NAME: str = "Fixora API"
    ENV: str = "dev"  # "dev" or "prod"

    # SQLite by default (no setup). Swap for Postgres in production via .env.
    DATABASE_URL: str = "sqlite:///./fixora.db"

    JWT_SECRET: str = "change-me-in-production"
    JWT_EXPIRE_MINUTES: int = 60 * 24 * 7  # 7 days
    OTP_EXPIRE_MINUTES: int = 5

    CORS_ORIGINS: str = "*"  # comma-separated list, or "*" for all


settings = Settings()
