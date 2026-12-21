from django.db import models
from django.db.models.functions import Lower

from apps.core.models import TimeStampedModel


class Subscriber(TimeStampedModel):
    class Status(models.TextChoices):
        PENDING = "pending", "À confirmer"
        CONFIRMED = "confirmed", "Abonné"
        UNSUBSCRIBED = "unsubscribed", "Désabonné"

    email = models.EmailField()
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.PENDING, db_index=True)
    confirmed_at = models.DateTimeField("confirmé le", null=True, blank=True)
    unsubscribed_at = models.DateTimeField("désabonné le", null=True, blank=True)
    source = models.CharField("origine", max_length=40, blank=True, help_text="Page d'inscription.")

    class Meta:
        verbose_name = "abonné"
        ordering = ["-created_at"]
        constraints = [models.UniqueConstraint(Lower("email"), name="subscriber_email_ci_unique")]

    def __str__(self):
        return self.email


class Campaign(TimeStampedModel):
    class Status(models.TextChoices):
        DRAFT = "draft", "Brouillon"
        SENDING = "sending", "En cours d'envoi"
        SENT = "sent", "Envoyée"

    subject = models.CharField("objet", max_length=180)
    body = models.TextField("contenu", help_text="Texte brut ; un lien de désabonnement est ajouté.")
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.DRAFT)
    sent_at = models.DateTimeField("envoyée le", null=True, blank=True)

    class Meta:
        verbose_name = "campagne"
        ordering = ["-created_at"]

    def __str__(self):
        return self.subject


class Delivery(TimeStampedModel):
    """Envoi d'une campagne à un abonné : permet de reprendre un envoi interrompu."""

    campaign = models.ForeignKey(Campaign, on_delete=models.CASCADE, related_name="deliveries")
    subscriber = models.ForeignKey(Subscriber, on_delete=models.CASCADE, related_name="deliveries")
    sent_at = models.DateTimeField(null=True, blank=True)
    error = models.CharField(max_length=300, blank=True)

    class Meta:
        constraints = [models.UniqueConstraint(fields=["campaign", "subscriber"], name="one_delivery_per_subscriber")]
