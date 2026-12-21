"""Rôles et droits de la plateforme : la seule source de vérité.

Les vues ne testent jamais un rôle directement, seulement une capacité. Les
droits d'un rôle se modifient donc ici, sans toucher au reste du code.
"""

from django.db import models


class Role(models.TextChoices):
    SUPER_ADMIN = "super_admin", "Super administrateur"
    ADMIN = "admin", "Administrateur"
    EDITOR_IN_CHIEF = "editor_in_chief", "Rédacteur en chef"
    JOURNALIST = "journalist", "Journaliste"
    AUTHOR = "author", "Auteur"
    MODERATOR = "moderator", "Modérateur"
    MEDIA_MANAGER = "media_manager", "Responsable média"
    PARTNER = "partner", "Partenaire"
    USER = "user", "Utilisateur"


class Capability:
    ARTICLES_WRITE = "articles.write"  # créer et modifier ses propres brouillons
    ARTICLES_EDIT_ANY = "articles.edit_any"
    ARTICLES_PUBLISH = "articles.publish"
    CATEGORIES_MANAGE = "categories.manage"
    VIDEOS_MANAGE = "videos.manage"
    PODCASTS_MANAGE = "podcasts.manage"
    LIVES_MANAGE = "lives.manage"
    LEARNING_MANAGE = "learning.manage"
    EVENTS_MANAGE = "events.manage"
    STARTUPS_MANAGE = "startups.manage"
    CREATORS_MANAGE = "creators.manage"
    COMMENTS_MODERATE = "comments.moderate"
    ADS_MANAGE = "ads.manage"
    NEWSLETTER_MANAGE = "newsletter.manage"
    REQUESTS_MANAGE = "requests.manage"
    USERS_MANAGE = "users.manage"
    ANALYTICS_VIEW = "analytics.view"
    SETTINGS_MANAGE = "settings.manage"


ALL_CAPABILITIES = frozenset(
    value for name, value in vars(Capability).items() if not name.startswith("_")
)

ROLE_CAPABILITIES = {
    Role.SUPER_ADMIN: ALL_CAPABILITIES,
    Role.ADMIN: ALL_CAPABILITIES,
    Role.EDITOR_IN_CHIEF: frozenset(
        {
            Capability.ARTICLES_WRITE,
            Capability.ARTICLES_EDIT_ANY,
            Capability.ARTICLES_PUBLISH,
            Capability.CATEGORIES_MANAGE,
            Capability.LEARNING_MANAGE,
            Capability.EVENTS_MANAGE,
            Capability.STARTUPS_MANAGE,
            Capability.CREATORS_MANAGE,
            Capability.COMMENTS_MODERATE,
            Capability.NEWSLETTER_MANAGE,
            Capability.ANALYTICS_VIEW,
        }
    ),
    Role.JOURNALIST: frozenset({Capability.ARTICLES_WRITE}),
    Role.AUTHOR: frozenset({Capability.ARTICLES_WRITE}),
    Role.MODERATOR: frozenset({Capability.COMMENTS_MODERATE}),
    Role.MEDIA_MANAGER: frozenset(
        {
            Capability.VIDEOS_MANAGE,
            Capability.PODCASTS_MANAGE,
            Capability.LIVES_MANAGE,
            Capability.ANALYTICS_VIEW,
        }
    ),
    Role.PARTNER: frozenset(),
    Role.USER: frozenset(),
}

# Seul un super administrateur peut attribuer ces rôles ou modifier ces comptes.
PRIVILEGED_ROLES = frozenset({Role.SUPER_ADMIN, Role.ADMIN})
