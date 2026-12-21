from django.conf import settings
from django.db import models
from django.db.models import Q
from django.utils import timezone

from .slugs import unique_slug


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField("créé le", auto_now_add=True)
    updated_at = models.DateTimeField("modifié le", auto_now=True)

    class Meta:
        abstract = True


# --- Contenus publiés par l'équipe (vidéos, podcasts, directs, formations) ----


class PublishedQuerySet(models.QuerySet):
    def published(self):
        return self.filter(status="published", published_at__lte=timezone.now())


class PublishedContent(TimeStampedModel):
    """Contenu géré par l'équipe. Une date de publication future le programme."""

    class Status(models.TextChoices):
        DRAFT = "draft", "Brouillon"
        PUBLISHED = "published", "Publié"
        ARCHIVED = "archived", "Archivé"

    title = models.CharField("titre", max_length=180)
    slug = models.SlugField(max_length=200, unique=True, blank=True)
    description = models.TextField(blank=True)
    status = models.CharField("statut", max_length=10, choices=Status.choices, default=Status.DRAFT)
    published_at = models.DateTimeField("date de publication", null=True, blank=True)
    is_featured = models.BooleanField("à la une", default=False)
    view_count = models.PositiveIntegerField("vues", default=0, editable=False)

    objects = PublishedQuerySet.as_manager()

    class Meta:
        abstract = True
        ordering = ["-published_at", "-id"]

    def __str__(self):
        return self.title

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = unique_slug(self, self.title)
        if self.status == self.Status.PUBLISHED and self.published_at is None:
            self.published_at = timezone.now()
        super().save(*args, **kwargs)


# --- Fiches proposées par la communauté (startups, événements, créateurs) -----


class SubmissionQuerySet(models.QuerySet):
    def approved(self):
        return self.filter(status="approved")


class Submission(TimeStampedModel):
    """Fiche proposée par un membre, visible seulement après validation."""

    class Status(models.TextChoices):
        PENDING = "pending", "En attente"
        APPROVED = "approved", "Validé"
        REJECTED = "rejected", "Refusé"

    name = models.CharField("nom", max_length=160)
    slug = models.SlugField(max_length=180, unique=True, blank=True)
    status = models.CharField(
        "statut", max_length=10, choices=Status.choices, default=Status.PENDING, db_index=True
    )
    review_note = models.CharField("motif du refus", max_length=300, blank=True)
    is_featured = models.BooleanField("mis en avant", default=False)
    submitted_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        verbose_name="proposé par",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="submitted_%(class)ss",
    )

    objects = SubmissionQuerySet.as_manager()

    class Meta:
        abstract = True
        ordering = ["name"]

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = unique_slug(self, self.name)
        super().save(*args, **kwargs)


# --- Demandes reçues par formulaire (contact, partenariats) -------------------


class InboxMessage(TimeStampedModel):
    class Status(models.TextChoices):
        NEW = "new", "Nouveau"
        IN_PROGRESS = "in_progress", "En cours"
        CLOSED = "closed", "Traité"

    name = models.CharField("nom", max_length=120)
    email = models.EmailField()
    phone = models.CharField("téléphone", max_length=30, blank=True)
    company = models.CharField("organisation", max_length=160, blank=True)
    message = models.TextField(max_length=5000)
    status = models.CharField(
        "statut", max_length=12, choices=Status.choices, default=Status.NEW, db_index=True
    )
    internal_note = models.TextField("note interne", blank=True)

    class Meta:
        abstract = True
        ordering = ["-created_at"]

    def __str__(self):
        return f"{self.name} ({self.get_status_display()})"


# --- Paramètres du site -------------------------------------------------------


class SiteSettings(models.Model):
    """Coordonnées et réseaux sociaux affichés sur le site (une seule ligne)."""

    contact_email = models.EmailField("email de contact", blank=True)
    contact_phone = models.CharField("téléphone", max_length=30, blank=True)
    whatsapp_url = models.URLField("WhatsApp", blank=True)
    youtube_url = models.URLField("YouTube", blank=True)
    facebook_url = models.URLField("Facebook", blank=True)
    instagram_url = models.URLField("Instagram", blank=True)
    linkedin_url = models.URLField("LinkedIn", blank=True)
    x_url = models.URLField("X", blank=True)

    class Meta:
        verbose_name = "paramètres du site"
        verbose_name_plural = "paramètres du site"
        constraints = [models.CheckConstraint(condition=Q(id=1), name="single_site_settings")]

    def __str__(self):
        return "Paramètres du site"

    @classmethod
    def load(cls):
        return cls.objects.get_or_create(pk=1)[0]
