from django.db import models

from apps.blogs.models import Author
from apps.categories.models import Category
from apps.core.embeds import player_for, validate_video_url
from apps.core.models import PublishedContent
from apps.core.validators import validate_image


class Livestream(PublishedContent):
    """Émission en direct. `status` règle la publication de la fiche, `state` le direct."""

    class State(models.TextChoices):
        SCHEDULED = "scheduled", "Programmé"
        LIVE = "live", "En direct"
        ENDED = "ended", "Terminé"
        CANCELLED = "cancelled", "Annulé"

    state = models.CharField("état", max_length=10, choices=State.choices, default=State.SCHEDULED, db_index=True)
    starts_at = models.DateTimeField("début prévu")
    ended_at = models.DateTimeField("fin", null=True, blank=True)
    cover = models.ImageField("image", upload_to="lives/", blank=True, validators=[validate_image])
    stream_url = models.URLField("lien du direct", validators=[validate_video_url])
    replay_url = models.URLField("lien de la rediffusion", blank=True, validators=[validate_video_url])
    presenter = models.ForeignKey(
        Author, verbose_name="présentateur", on_delete=models.SET_NULL, null=True, blank=True, related_name="lives"
    )
    category = models.ForeignKey(
        Category, verbose_name="catégorie", on_delete=models.PROTECT, null=True, blank=True, related_name="lives"
    )

    class Meta(PublishedContent.Meta):
        verbose_name = "direct"
        ordering = ["starts_at"]
        indexes = [models.Index(fields=["state", "starts_at"], name="live_state_start_idx")]

    @property
    def player(self):
        """Le direct pendant l'émission, puis la rediffusion si elle existe."""
        if self.state == self.State.ENDED:
            return player_for(self.replay_url or self.stream_url)
        if self.state == self.State.CANCELLED:
            return None
        return player_for(self.stream_url)
