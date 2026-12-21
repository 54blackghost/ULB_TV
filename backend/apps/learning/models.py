from django.conf import settings
from django.db import models

from apps.blogs.models import Author
from apps.core.embeds import player_for, validate_video_url
from apps.core.models import PublishedContent, TimeStampedModel
from apps.core.validators import validate_document, validate_image


class Topic(models.TextChoices):
    AI = "ai", "Intelligence artificielle"
    PROGRAMMING = "programming", "Programmation"
    WEB = "web", "Développement web"
    SECURITY = "security", "Cybersécurité"
    ENTREPRENEURSHIP = "entrepreneurship", "Entrepreneuriat"
    MARKETING = "marketing", "Marketing digital"
    TOOLS = "tools", "Outils numériques"
    PRODUCTIVITY = "productivity", "Productivité"


class Level(models.TextChoices):
    BEGINNER = "beginner", "Débutant"
    INTERMEDIATE = "intermediate", "Intermédiaire"
    ADVANCED = "advanced", "Avancé"


class Resource(PublishedContent):
    """Tutoriel, guide, vidéo ou ressource téléchargeable.

    Toutes les ressources sont gratuites. Pour des formations payantes, un champ
    d'accès et un module de paiement s'ajouteront ici sans changer le reste.
    """

    class Kind(models.TextChoices):
        TUTORIAL = "tutorial", "Tutoriel"
        GUIDE = "guide", "Guide pratique"
        VIDEO = "video", "Vidéo"
        DOWNLOAD = "download", "Ressource téléchargeable"

    kind = models.CharField("type", max_length=10, choices=Kind.choices)
    topic = models.CharField("thème", max_length=20, choices=Topic.choices, db_index=True)
    level = models.CharField("niveau", max_length=12, choices=Level.choices, db_index=True)
    body = models.TextField("contenu", blank=True, help_text="Markdown.")
    cover = models.ImageField("image", upload_to="learning/", blank=True, validators=[validate_image])
    video_url = models.URLField("lien vidéo", blank=True, validators=[validate_video_url])
    file = models.FileField("fichier", upload_to="learning/files/", blank=True, validators=[validate_document])
    duration_minutes = models.PositiveSmallIntegerField("durée (min)", default=0)
    author = models.ForeignKey(
        Author, verbose_name="auteur", on_delete=models.SET_NULL, null=True, blank=True, related_name="resources"
    )

    class Meta(PublishedContent.Meta):
        verbose_name = "ressource"
        indexes = [models.Index(fields=["status", "-published_at"], name="resource_status_date_idx")]

    @property
    def player(self):
        return player_for(self.video_url) if self.video_url else None


class LearningPath(PublishedContent):
    """Parcours : une suite ordonnée de ressources."""

    topic = models.CharField("thème", max_length=20, choices=Topic.choices, db_index=True)
    level = models.CharField("niveau", max_length=12, choices=Level.choices)
    cover = models.ImageField("image", upload_to="learning/paths/", blank=True, validators=[validate_image])
    resources = models.ManyToManyField(Resource, through="PathStep", related_name="paths")

    class Meta(PublishedContent.Meta):
        verbose_name = "parcours"
        verbose_name_plural = "parcours"
        indexes = [models.Index(fields=["status", "-published_at"], name="path_status_date_idx")]


class PathStep(models.Model):
    path = models.ForeignKey(LearningPath, on_delete=models.CASCADE, related_name="steps")
    resource = models.ForeignKey(Resource, on_delete=models.CASCADE, related_name="steps")
    position = models.PositiveSmallIntegerField("ordre")

    class Meta:
        verbose_name = "étape"
        ordering = ["position"]
        constraints = [
            models.UniqueConstraint(fields=["path", "resource"], name="resource_once_per_path"),
            models.UniqueConstraint(fields=["path", "position"], name="step_position_unique"),
        ]


class Completion(TimeStampedModel):
    """Ressource terminée par un utilisateur : base du suivi de progression."""

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="completions")
    resource = models.ForeignKey(Resource, on_delete=models.CASCADE, related_name="completions")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["user", "resource"], name="one_completion_per_resource")]
