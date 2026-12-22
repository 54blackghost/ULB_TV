"""Développement local."""

import os

from .base import *  # noqa: F403
from .base import BASE_DIR, DATABASES, database_config, env_list

DEBUG = True
SECRET_KEY = os.environ.get("SECRET_KEY") or "dev-uniquement-ne-jamais-utiliser-en-production-0123456789"
ALLOWED_HOSTS = ["localhost", "127.0.0.1", "[::1]"]

# Sans DATABASE_URL, on travaille sur une base SQLite locale.
if not DATABASES:
    DATABASES["default"] = database_config(f"sqlite:///{(BASE_DIR / 'dev.sqlite3').as_posix()}")

CORS_ALLOWED_ORIGINS = env_list(
    "CORS_ALLOWED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173"
)
# Vite change de port quand 5173 est occupé (5174, 5175...) : en local, tout port de la machine
# est accepté. La production garde sa liste explicite de domaines (voir production.py).
CORS_ALLOWED_ORIGIN_REGEXES = [r"^http://(localhost|127\.0\.0\.1):\d+$"]
