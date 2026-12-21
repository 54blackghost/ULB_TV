from django.conf import settings
from django.db import models

from apps.core.models import TimeStampedModel


class Notification(TimeStampedModel):
    class Kind(models.TextChoices):
        ARTICLE = "article", "Article"
        COMMENT = "comment", "Commentaire"
        SUBMISSION = "submission", "Fiche proposée"

    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications"
    )
    kind = models.CharField("type", max_length=12, choices=Kind.choices)
    message = models.CharField(max_length=600)
    url = models.CharField("lien interne", max_length=300, blank=True)
    read_at = models.DateTimeField("lue le", null=True, blank=True)

    class Meta:
        ordering = ["-created_at", "-id"]
        indexes = [models.Index(fields=["user", "read_at"], name="notif_user_read_idx")]

    def __str__(self):
        return self.message
