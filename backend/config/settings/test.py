"""Tests : ne lisent jamais DATABASE_URL, pour ne pas toucher la base réelle.

Par défaut SQLite en mémoire ; définir TEST_DATABASE_URL pour tester sur PostgreSQL.
"""

import copy
import os
import tempfile

from .base import *  # noqa: F403
from .base import REST_FRAMEWORK as BASE_REST_FRAMEWORK
from .base import database_config

DEBUG = False
SECRET_KEY = "cle-de-test-sans-valeur-0123456789-0123456789"
ALLOWED_HOSTS = ["testserver"]
DATABASES = {"default": database_config(os.environ.get("TEST_DATABASE_URL") or "sqlite://:memory:")}
PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]
MEDIA_ROOT = tempfile.mkdtemp(prefix="ulbtv-tests-")

REST_FRAMEWORK = copy.deepcopy(BASE_REST_FRAMEWORK)
REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"] = {
    scope: "100000/min" for scope in BASE_REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]
}

# Les refus (401, 403, 404...) sont attendus dans les tests : inutile de les afficher.
LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "loggers": {"django.request": {"level": "ERROR"}},
}
