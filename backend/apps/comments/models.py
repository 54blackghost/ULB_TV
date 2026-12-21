from django.conf import settings
from django.db import models

from apps.blogs.models import Article
from apps.core.models import TimeStampedModel

# Au-delà de ce nombre de signalements, le commentaire est masqué en attendant un modérateur.
REPORTS_BEFORE_HIDING = 3


class Comment(TimeStampedModel):
    class Status(models.TextChoices):
        VISIBLE = "visible", "Visible"
        PENDING = "pending", "À modérer"
        HIDDEN = "hidden", "Masqué"
        DELETED = "deleted", "Supprimé par son auteur"

    article = models.ForeignKey(Article, on_delete=models.CASCADE, related_name="comments")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="comments")
    parent = models.ForeignKey(
        "self", verbose_name="en réponse à", on_delete=models.CASCADE, null=True, blank=True, related_name="replies"
    )
    body = models.TextField("texte", max_length=2000)
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.VISIBLE, db_index=True)

    class Meta:
        verbose_name = "commentaire"
        ordering = ["created_at", "id"]
        indexes = [models.Index(fields=["article", "parent", "status"], name="comment_thread_idx")]

    def __str__(self):
        return self.body[:60]


class CommentLike(TimeStampedModel):
    comment = models.ForeignKey(Comment, on_delete=models.CASCADE, related_name="likes")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="comment_likes")

    class Meta:
        constraints = [models.UniqueConstraint(fields=["comment", "user"], name="one_like_per_user_comment")]


class CommentReport(TimeStampedModel):
    class Reason(models.TextChoices):
        SPAM = "spam", "Spam ou publicité"
        ABUSE = "abuse", "Insulte ou harcèlement"
        HATE = "hate", "Discours haineux"
        FALSE = "false", "Fausse information"
        OTHER = "other", "Autre"

    comment = models.ForeignKey(Comment, on_delete=models.CASCADE, related_name="reports")
    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="comment_reports")
    reason = models.CharField("motif", max_length=10, choices=Reason.choices)
    details = models.CharField("précisions", max_length=300, blank=True)
    resolved = models.BooleanField("traité", default=False)

    class Meta:
        verbose_name = "signalement"
        constraints = [models.UniqueConstraint(fields=["comment", "user"], name="one_report_per_user_comment")]
