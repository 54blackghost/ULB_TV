"""Réglages communs à tous les environnements.

Aucun secret n'est écrit ici : tout vient de l'environnement (voir .env.example).
"""

import os
from datetime import timedelta
from pathlib import Path

import dj_database_url
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent.parent

# Les variables déjà définies dans l'environnement gardent la priorité sur .env.
load_dotenv(BASE_DIR / ".env")


def env_bool(name, default=False):
    value = os.environ.get(name)
    return default if value is None else value.strip().lower() in {"1", "true", "yes", "on"}


def env_list(name, default=""):
    return [item.strip() for item in os.environ.get(name, default).split(",") if item.strip()]


INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    # Bibliothèques
    "corsheaders",
    "django_filters",
    "rest_framework",
    "rest_framework_simplejwt.token_blacklist",
    "drf_spectacular",
    # ULB TV
    "apps.core",
    "apps.accounts",
    "apps.categories",
    "apps.blogs",
    "apps.comments",
    "apps.media",
    "apps.podcasts",
    "apps.livestreams",
    "apps.startups",
    "apps.events",
    "apps.learning",
    "apps.creators",
    "apps.newsletter",
    "apps.advertising",
    "apps.notifications",
    "apps.search",
    "apps.analytics",
    "apps.contact",
    "apps.partnerships",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "whitenoise.middleware.WhiteNoiseMiddleware",
    "corsheaders.middleware.CorsMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"
WSGI_APPLICATION = "config.wsgi.application"
ASGI_APPLICATION = "config.asgi.application"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]


# --- Base de données -------------------------------------------------------

def database_config(url):
    """Construit la configuration à partir d'une URL PostgreSQL (ou SQLite en local)."""
    config = dj_database_url.parse(url, conn_max_age=600, conn_health_checks=True)
    if config["ENGINE"] == "django.db.backends.postgresql":
        options = config.setdefault("OPTIONS", {})
        if env_bool("DATABASE_SSL", True):
            options.setdefault("sslmode", "require")
        # Schéma dédié : isole les tables de `public`, que Supabase expose par son API.
        schema = os.environ.get("DB_SCHEMA", "").strip()
        if schema:
            options["options"] = f"-c search_path={schema}"
    return config


DATABASE_URL = os.environ.get("DATABASE_URL")
DATABASES = {"default": database_config(DATABASE_URL)} if DATABASE_URL else {}

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"


# --- Authentification ------------------------------------------------------

AUTH_USER_MODEL = "accounts.User"

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator"},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

SIMPLE_JWT = {
    "ACCESS_TOKEN_LIFETIME": timedelta(minutes=15),
    "REFRESH_TOKEN_LIFETIME": timedelta(days=7),
    "ROTATE_REFRESH_TOKENS": True,
    "BLACKLIST_AFTER_ROTATION": True,
    "UPDATE_LAST_LOGIN": True,
    # Un changement de mot de passe invalide les jetons d'accès déjà émis.
    "CHECK_REVOKE_TOKEN": True,
}


# --- API -------------------------------------------------------------------

REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": [
        "rest_framework_simplejwt.authentication.JWTAuthentication",
    ],
    # Fermé par défaut en écriture : chaque vue précise ensuite ses permissions.
    "DEFAULT_PERMISSION_CLASSES": [
        "rest_framework.permissions.IsAuthenticatedOrReadOnly",
    ],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"],
    "DEFAULT_PAGINATION_CLASS": "apps.core.pagination.DefaultPagination",
    "DEFAULT_FILTER_BACKENDS": [
        "django_filters.rest_framework.DjangoFilterBackend",
        "rest_framework.filters.SearchFilter",
        "rest_framework.filters.OrderingFilter",
    ],
    "DEFAULT_THROTTLE_CLASSES": [
        "rest_framework.throttling.AnonRateThrottle",
        "rest_framework.throttling.UserRateThrottle",
        "rest_framework.throttling.ScopedRateThrottle",
    ],
    "DEFAULT_THROTTLE_RATES": {
        # Une page d'accueil déclenche une quinzaine de requêtes, et de nombreux lecteurs partagent
        # une même adresse IP (réseaux mobiles, campus, cybercafés) : la lecture reste large,
        # les actions sensibles ont leurs propres limites strictes ci-dessous.
        "anon": "600/min",
        "user": "600/min",
        "login": "10/min",
        "register": "10/hour",
        "password_reset": "5/hour",
        "comment": "10/min",
        "submission": "10/hour",
        "inbox": "10/hour",
        "newsletter": "10/hour",
    },
    "DEFAULT_SCHEMA_CLASS": "drf_spectacular.openapi.AutoSchema",
    "EXCEPTION_HANDLER": "apps.core.exceptions.api_exception_handler",
}

SPECTACULAR_SETTINGS = {
    "TITLE": "API ULB TV",
    "DESCRIPTION": "API REST de la plateforme média ULB TV — La voix de la tech africaine.",
    "VERSION": "1.0.0",
    "SERVE_INCLUDE_SCHEMA": False,
    "COMPONENT_SPLIT_REQUEST": True,
    # Plusieurs modèles ont un champ « status », « kind » ou « format » : noms explicites.
    "ENUM_NAME_OVERRIDES": {
        "ArticleStatusEnum": "apps.blogs.models.Article.Status",
        "PublicationStatusEnum": "apps.core.models.PublishedContent.Status",
        "SubmissionStatusEnum": "apps.core.models.Submission.Status",
        "InboxStatusEnum": "apps.core.models.InboxMessage.Status",
        "CommentStatusEnum": "apps.comments.models.Comment.Status",
        "CampaignStatusEnum": "apps.advertising.models.AdCampaign.Status",
        "NewsletterCampaignStatusEnum": "apps.newsletter.models.Campaign.Status",
        "SubscriberStatusEnum": "apps.newsletter.models.Subscriber.Status",
        "LiveStateEnum": "apps.livestreams.models.Livestream.State",
        "VideoFormatEnum": "apps.media.models.Video.Format",
        "AdFormatEnum": "apps.advertising.models.AdCampaign.Format",
        "EventKindEnum": "apps.events.models.Event.Kind",
        "ResourceKindEnum": "apps.learning.models.Resource.Kind",
        "ContactKindEnum": "apps.contact.models.ContactRequest.Kind",
        "PartnershipKindEnum": "apps.partnerships.models.PartnershipRequest.Kind",
        "NotificationKindEnum": "apps.notifications.models.Notification.Kind",
        "ReactionKindEnum": "apps.blogs.models.ArticleReaction.Kind",
    },
}

CORS_ALLOWED_ORIGINS = env_list("CORS_ALLOWED_ORIGINS")
CSRF_TRUSTED_ORIGINS = env_list("CSRF_TRUSTED_ORIGINS")


# --- Internationalisation --------------------------------------------------

LANGUAGE_CODE = "fr-fr"
TIME_ZONE = "Africa/Douala"
USE_I18N = True
USE_TZ = True


# --- Fichiers --------------------------------------------------------------

STATIC_URL = "static/"
STATIC_ROOT = BASE_DIR / "staticfiles"
MEDIA_URL = "media/"
MEDIA_ROOT = BASE_DIR / "media"

MAX_IMAGE_SIZE_MB = 5
MAX_AUDIO_SIZE_MB = 150
MAX_DOCUMENT_SIZE_MB = 25
DATA_UPLOAD_MAX_MEMORY_SIZE = 10 * 1024 * 1024


# --- Email -----------------------------------------------------------------

MAILERS = {
    "default": {"BACKEND": "django.core.mail.backends.console.EmailBackend"},
}


DEFAULT_FROM_EMAIL = os.environ.get("DEFAULT_FROM_EMAIL", "ULB TV <ne-pas-repondre@localhost>")
# Adresse du site React, utilisée dans les liens des emails.
FRONTEND_URL = os.environ.get("FRONTEND_URL", "http://localhost:5173").rstrip("/")


# --- Journalisation --------------------------------------------------------

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "formatters": {
        "standard": {"format": "{asctime} {levelname} {name} {message}", "style": "{"},
    },
    "handlers": {
        "console": {"class": "logging.StreamHandler", "formatter": "standard"},
    },
    "root": {"handlers": ["console"], "level": "INFO"},
}
