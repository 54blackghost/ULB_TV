from django.db import models

from apps.core.models import InboxMessage, TimeStampedModel
from apps.core.slugs import unique_slug
from apps.core.validators import validate_image


class Partner(TimeStampedModel):
    """Entreprise ou organisation partenaire, et annonceur des campagnes."""

    name = models.CharField("nom", max_length=160, unique=True)
    slug = models.SlugField(max_length=180, unique=True, blank=True)
    logo = models.ImageField(upload_to="partners/", blank=True, validators=[validate_image])
    website = models.URLField("site web", blank=True)
    description = models.TextField(blank=True)
    contact_name = models.CharField("contact", max_length=120, blank=True)
    contact_email = models.EmailField("email du contact", blank=True)
    is_public = models.BooleanField("affiché sur le site", default=False)
    position = models.PositiveSmallIntegerField("ordre", default=0)

    class Meta:
        verbose_name = "partenaire"
        ordering = ["position", "name"]

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = unique_slug(self, self.name)
        super().save(*args, **kwargs)


class PartnershipRequest(InboxMessage):
    class Kind(models.TextChoices):
        PARTNERSHIP = "partnership", "Devenir partenaire"
        ADVERTISING = "advertising", "Espace publicitaire"
        SPONSORED = "sponsored", "Contenu sponsorisé"
        STARTUP_PROMOTION = "startup_promotion", "Promotion de startup"
        EVENT_COVERAGE = "event_coverage", "Couverture d'événement"
        PODCAST = "podcast", "Podcast sponsorisé"

    kind = models.CharField("type", max_length=20, choices=Kind.choices, db_index=True)
    budget = models.CharField("budget indicatif", max_length=80, blank=True)
    partner = models.ForeignKey(
        Partner, verbose_name="partenaire créé", on_delete=models.SET_NULL, null=True, blank=True, related_name="requests"
    )

    class Meta(InboxMessage.Meta):
        verbose_name = "demande de partenariat"
        verbose_name_plural = "demandes de partenariat"
