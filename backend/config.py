"""
NAJAH-AI v5 — Configuration centralisee
Toutes les variables d'environnement sont lues depuis .env
"""
import os
from pathlib import Path
from dotenv import load_dotenv

# Charger .env depuis la racine du projet (najah_v5/)
BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")

class Config:
    # Chemins
    BASE_DIR    = BASE_DIR
    BACKEND_DIR = BASE_DIR / "backend"
    FRONTEND_DIR= BASE_DIR / "frontend"
    MODELS_DIR  = BASE_DIR / "models"
    DATA_DIR    = BASE_DIR / "data"

    # Flask
    SECRET_KEY  = os.getenv("SECRET_KEY", "najah_dev_secret_2025")
    DEBUG       = os.getenv("APP_ENV", "development") == "development"
    APP_URL     = os.getenv("APP_URL", "http://localhost:5000")
    FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:3000")

    # JWT
    JWT_SECRET       = os.getenv("JWT_SECRET", "najah_jwt_dev_2025")
    JWT_EXPIRY_HOURS = int(os.getenv("JWT_EXPIRY_HOURS", "8"))
    JWT_ALGORITHM    = "HS256"

    # PostgreSQL
    PG_HOST = os.getenv("POSTGRES_HOST", "localhost")
    PG_PORT = int(os.getenv("POSTGRES_PORT", "5432"))
    PG_DB   = os.getenv("POSTGRES_DB", "najah_ai")
    PG_USER = os.getenv("POSTGRES_USER", "postgres")
    PG_PASS = os.getenv("POSTGRES_PASSWORD", "postgres")

    @classmethod
    def pg_dsn(cls):
        return f"host={cls.PG_HOST} port={cls.PG_PORT} dbname={cls.PG_DB} user={cls.PG_USER} password={cls.PG_PASS}"

    # Email SMTP
    SMTP_HOST      = os.getenv("SMTP_HOST", "sandbox.smtp.mailtrap.io")
    SMTP_PORT      = int(os.getenv("SMTP_PORT", "2525"))
    SMTP_USER      = os.getenv("SMTP_USER", "")
    SMTP_PASS      = os.getenv("SMTP_PASS", "")
    MAIL_FROM      = os.getenv("MAIL_FROM", "noreply@najah-ai.ma")
    MAIL_FROM_NAME = os.getenv("MAIL_FROM_NAME", "NAJAH-AI Platform")

    # Rate limiting
    RATE_LIMIT_LOGIN    = os.getenv("RATE_LIMIT_LOGIN", "5 per minute")
    RATE_LIMIT_REGISTER = os.getenv("RATE_LIMIT_REGISTER", "3 per hour")

cfg = Config()
