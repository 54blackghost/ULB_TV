from django.db import models
from django.db.models import Q

from apps.blogs.models import Author
from apps.categories.models import Category
from apps.core.models import PublishedContent, TimeStampedModel
from apps.core.slugs import unique_slug
from apps.core.validators import validate_audio, validate_image


class PodcastShow(PublishedContent):
    """Émission : regroupe des épisodes et présente ses animateurs."""

    cover = models.ImageField("couverture", upload_to="podcasts/", blank=True, validators=[validate_image])
    category = models.ForeignKey(
        Category, verbose_name="catégorie", on_delete=models.PROTECT, related_name="podcast_shows"
    )
    hosts = models.ManyToManyField(Author, verbose_name="animateurs", blank=True, related_name="podcast_shows")
    spotify_url = models.URLField(blank=True)
    apple_podcasts_url = models.URLField(blank=True)
    youtube_url = models.URLField(blank=True)

    class Meta(PublishedContent.Meta):
        verbose_name = "émission"
        indexes = [models.Index(fields=["status", "-published_at"], name="show_status_date_idx")]


class PodcastGuest(TimeStampedModel):
    name = models.CharField("nom", max_length=120)
    slug = models.SlugField(max_length=140, unique=True, blank=True)
    job_title = models.CharField("fonction", max_length=160, blank=True)
    bio = models.TextField("biographie", blank=True)
    avatar = models.ImageField("photo", upload_to="podcasts/guests/", blank=True, validators=[validate_image])
    website = models.URLField("site web", blank=True)

    class Meta:
        verbose_name = "invité"
        ordering = ["name"]

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = unique_slug(self, self.name)
        super().save(*args, **kwargs)


class PodcastEpisode(PublishedContent):
    show = models.ForeignKey(PodcastShow, verbose_name="émission", on_delete=models.PROTECT, related_name="episodes")
    season = models.PositiveSmallIntegerField("saison", default=1)
    number = models.PositiveSmallIntegerField("numéro")
    cover = models.ImageField(
        "couverture", upload_to="podcasts/episodes/", blank=True, validators=[validate_image],
        help_text="Facultatif : celle de l'émission est utilisée sinon.",
    )  # fmt: skip
    audio_file = models.FileField("fichier audio", upload_to="podcasts/audio/%Y/", blank=True, validators=[validate_audio])
    audio_url = models.URLField("lien audio externe", blank=True)
    duration_seconds = models.PositiveIntegerField("durée (secondes)", default=0)
    guests = models.ManyToManyField(PodcastGuest, verbose_name="invités", blank=True, related_name="episodes")
    spotify_url = models.URLField(blank=True)
    apple_podcasts_url = models.URLField(blank=True)
    youtube_url = models.URLField(blank=True)

    class Meta(PublishedContent.Meta):
        verbose_name = "épisode"
        constraints = [
            models.UniqueConstraint(fields=["show", "season", "number"], name="episode_number_unique"),
            models.CheckConstraint(
                condition=~Q(status="published") | ~Q(audio_file="") | ~Q(audio_url=""),
                name="published_episode_has_audio",
                violation_error_message="Un épisode publié doit avoir un fichier ou un lien audio.",
            ),
        ]
        indexes = [models.Index(fields=["status", "-published_at"], name="episode_status_date_idx")]
