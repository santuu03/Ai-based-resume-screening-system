"""
config.py — Centralised configuration management.
Loads settings from environment variables with sensible defaults.
"""

import os
from dotenv import load_dotenv

# Load .env file if it exists
load_dotenv()


class Config:
    # ── Flask ────────────────────────────────────────────────
    SECRET_KEY: str = os.getenv("SECRET_KEY", "dev-secret-key-please-change")
    DEBUG: bool = os.getenv("FLASK_DEBUG", "1") == "1"

    # ── File Upload ──────────────────────────────────────────
    MAX_CONTENT_LENGTH: int = int(os.getenv("MAX_CONTENT_LENGTH", 16 * 1024 * 1024))
    UPLOAD_FOLDER: str = os.getenv("UPLOAD_FOLDER", "uploads")
    ALLOWED_EXTENSIONS: set = {"pdf", "docx"}

    # ── Database ─────────────────────────────────────────────
    MONGO_URI: str = os.getenv("MONGO_URI", "")
    SQLITE_DB_PATH: str = os.getenv("SQLITE_DB_PATH", "resume_screening.db")

    # ── CORS ─────────────────────────────────────────────────
    ALLOWED_ORIGINS: list = [
        o.strip()
        for o in os.getenv(
            "ALLOWED_ORIGINS", "http://localhost:5173,http://localhost:3000"
        ).split(",")
    ]
