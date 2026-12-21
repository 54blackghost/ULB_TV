from django.db import models
from django.db.models import F, Q
from django.utils import timezone

from apps.core.embeds import validate_video_url
from apps.core.models import TimeStampedModel
from apps.core.validators import validate_image
from apps.partnerships.models import Partner


class CampaignQuerySet(models.QuerySet):
    def live(self, placement=None):
        """Campagnes affichables : validées et dans leur période de diffusion."""
        today = timezone.localdate()
        queryset = self.filter(status=AdCampaign.Status.APPROVED, starts_on__lte=today, ends_on__gte=today)
        return queryset.filter(placement=placement) if placement else queryset


class AdCampaign(TimeStampedModel):
    class Status(models.TextChoices):
        DRAFT = "draft", "Brouillon"
        PENDING = "pending", "En attente de validation"
        APPROVED = "approved", "Validée"
        REJECTED = "rejected", "Refusée"
        PAUSED = "paused", "En pause"

    class Placement(models.TextChoices):
        HOME_BANNER = "home_banner", "Accueil : bannière"
        SIDEBAR = "sidebar", "Colonne latérale"
        ARTICLE_INLINE = "article_inline", "Dans un article"
        VIDEO_PAGE = "video_page", "Page vidéo"
        NEWSLETTER = "newsletter", "Newsletter"

    class Format(models.TextChoices):
        IMAGE = "image", "Bannière image"
        VIDEO = "video", "Vidéo"
        STARTUP = "startup", "Promotion de startup"
        EVENT = "event", "Promotion d'événement"

    name = models.CharField("nom", max_length=160)
    advertiser = models.ForeignKey(Partner, verbose_name="annonceur", on_delete=models.PROTECT, related_name="campaigns")
    format = models.CharField(max_length=10, choices=Format.choices, default=Format.IMAGE)
    placement = models.CharField("emplacement", max_length=16, choices=Placement.choices, db_index=True)
    headline = models.CharField("accroche", max_length=120, blank=True)
    image = models.ImageField(upload_to="ads/", blank=True, validators=[validate_image])
    video_url = models.URLField("vidéo", blank=True, validators=[validate_video_url])
    target_url = models.URLField("URL de destination")
    starts_on = models.DateField("début")
    ends_on = models.DateField("fin")
    status = models.CharField(max_length=10, choices=Status.choices, default=Status.DRAFT, db_index=True)
    budget = models.DecimalField("budget indicatif (FCFA)", max_digits=12, decimal_places=0, null=True, blank=True)
    impressions = models.PositiveIntegerField("affichages", default=0, editable=False)
    clicks = models.PositiveIntegerField("clics", default=0, editable=False)

    objects = CampaignQuerySet.as_manager()

    class Meta:
        verbose_name = "campagne publicitaire"
        verbose_name_plural = "campagnes publicitaires"
        ordering = ["-starts_on", "-id"]
        constraints = [
            models.CheckConstraint(
                condition=Q(ends_on__gte=F("starts_on")),
                name="ad_ends_after_start",
                violation_error_message="La fin doit suivre le début.",
            ),
        ]

    def __str__(self):
        return self.name


class AdDailyStat(models.Model):
    campaign = models.ForeignKey(AdCampaign, on_delete=models.CASCADE, related_name="daily_stats")
    date = models.DateField()
    impressions = models.PositiveIntegerField(default=0)
    clicks = models.PositiveIntegerField(default=0)

    class Meta:
        ordering = ["date"]
        constraints = [models.UniqueConstraint(fields=["campaign", "date"], name="ad_stat_per_day")]
