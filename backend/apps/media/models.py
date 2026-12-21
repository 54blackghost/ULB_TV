from django.db import models
from django.db.models import Q

from apps.blogs.models import Author
from apps.categories.models import Category, Tag
from apps.core.embeds import default_thumbnail, player_for, validate_video_url
from apps.core.models import PublishedContent
from apps.core.validators import validate_image


class Video(PublishedContent):
    """Vidéo hébergée chez YouTube, Vimeo ou un stockage de fichiers externe."""

    class Format(models.TextChoices):
        INTERVIEW = "interview", "Interview"
        REPORT = "report", "Reportage"
        DOCUMENTARY = "documentary", "Documentaire"
        SHOW = "show", "Émission"
        TUTORIAL = "tutorial", "Tutoriel"

    video_url = models.URLField("lien de la vidéo", validators=[validate_video_url])
    thumbnail = models.ImageField("miniature", upload_to="videos/", blank=True, validators=[validate_image])
    duration_seconds = models.PositiveIntegerField("durée (secondes)", default=0)
    format = models.CharField(max_length=12, choices=Format.choices, default=Format.REPORT)
    category = models.ForeignKey(Category, verbose_name="catégorie", on_delete=models.PROTECT, related_name="videos")
    tags = models.ManyToManyField(Tag, blank=True, related_name="videos")
    presenter = models.ForeignKey(
        Author, verbose_name="présentateur", on_delete=models.SET_NULL, null=True, blank=True, related_name="videos"
    )
    is_sponsored = models.BooleanField("sponsorisée", default=False)
    sponsor_name = models.CharField("sponsor", max_length=120, blank=True)

    class Meta(PublishedContent.Meta):
        verbose_name = "vidéo"
        constraints = [
            models.CheckConstraint(
                condition=Q(is_sponsored=False) | ~Q(sponsor_name=""),
                name="video_sponsored_requires_name",
                violation_error_message="Une vidéo sponsorisée doit indiquer le nom du sponsor.",
            ),
        ]
        indexes = [models.Index(fields=["status", "-published_at"], name="video_status_date_idx")]

    @property
    def player(self):
        return player_for(self.video_url)

    @property
    def fallback_thumbnail(self):
        return default_thumbnail(self.video_url)
