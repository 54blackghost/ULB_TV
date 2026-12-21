from django.db import models

from apps.core.models import InboxMessage


class ContactRequest(InboxMessage):
    """Message envoyé depuis un formulaire du site.

    Les propositions de startups, d'événements et de profils ont leurs propres
    formulaires structurés ; les partenariats ont le module partnerships.
    """

    class Kind(models.TextChoices):
        GENERAL = "general", "Contact général"
        COVERAGE = "coverage", "Demande de couverture médiatique"
        INTERVIEW = "interview", "Proposition d'interview"

    kind = models.CharField("type", max_length=10, choices=Kind.choices, default=Kind.GENERAL, db_index=True)
    subject = models.CharField("objet", max_length=180)

    class Meta(InboxMessage.Meta):
        verbose_name = "message de contact"
        verbose_name_plural = "messages de contact"
