from django.db import models

from apps.core.countries import COUNTRIES
from apps.core.models import Submission, TimeStampedModel
from apps.core.validators import validate_image


class CreatorProfile(Submission):
    """Profil public d'un talent, validé par l'équipe avant publication."""

    class Field(models.TextChoices):
        DEVELOPER = "developer", "Développement"
        DESIGNER = "designer", "Design"
        ENTREPRENEUR = "entrepreneur", "Entrepreneuriat"
        CONTENT = "content", "Création de contenu"
        AI = "ai", "Intelligence artificielle"
        RESEARCH = "research", "Recherche"
        INNOVATION = "innovation", "Innovation"

    photo = models.ImageField(upload_to="creators/", blank=True, validators=[validate_image])
    headline = models.CharField("titre", max_length=160)
    bio = models.TextField("biographie")
    country = models.CharField("pays", max_length=2, choices=COUNTRIES, db_index=True)
    field = models.CharField("domaine", max_length=12, choices=Field.choices, db_index=True)
    skills = models.JSONField("compétences", default=list, blank=True)
    achievements = models.TextField("réalisations", blank=True)
    portfolio_url = models.URLField("portfolio", blank=True)
    website = models.URLField("site web", blank=True)
    linkedin = models.URLField(blank=True)
    github = models.URLField(blank=True)
    x_url = models.URLField("X", blank=True)
    youtube = models.URLField(blank=True)

    class Meta(Submission.Meta):
        verbose_name = "profil créateur"
        verbose_name_plural = "profils créateurs"


class CreatorProject(TimeStampedModel):
    creator = models.ForeignKey(CreatorProfile, on_delete=models.CASCADE, related_name="projects")
    title = models.CharField("titre", max_length=160)
    description = models.TextField(blank=True)
    url = models.URLField("lien", blank=True)
    image = models.ImageField(upload_to="creators/projects/", blank=True, validators=[validate_image])
    position = models.PositiveSmallIntegerField("ordre", default=0)

    class Meta:
        verbose_name = "projet"
        ordering = ["position", "id"]

    def __str__(self):
        return self.title
