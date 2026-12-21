from django.core.validators import MaxValueValidator, MinValueValidator
from django.db import models

from apps.blogs.models import Article
from apps.core.countries import COUNTRIES
from apps.core.models import Submission
from apps.core.validators import validate_image


class Startup(Submission):
    class Sector(models.TextChoices):
        FINTECH = "fintech", "Fintech"
        AI = "ai", "Intelligence artificielle"
        HEALTH = "health", "Santé"
        EDTECH = "edtech", "Éducation"
        AGRITECH = "agritech", "Agriculture"
        ENERGY = "energy", "Énergie et climat"
        LOGISTICS = "logistics", "Logistique et mobilité"
        ECOMMERCE = "ecommerce", "E-commerce"
        MEDIA = "media", "Médias et création"
        SECURITY = "security", "Cybersécurité"
        SOFTWARE = "software", "Logiciel et SaaS"
        OTHER = "other", "Autre"

    tagline = models.CharField("accroche", max_length=160)
    description = models.TextField()
    product = models.TextField("produit ou service", blank=True)
    logo = models.ImageField(upload_to="startups/logos/", blank=True, validators=[validate_image])
    cover = models.ImageField("couverture", upload_to="startups/covers/", blank=True, validators=[validate_image])
    country = models.CharField("pays", max_length=2, choices=COUNTRIES, db_index=True)
    city = models.CharField("ville", max_length=80, blank=True)
    sector = models.CharField("secteur", max_length=12, choices=Sector.choices, db_index=True)
    founders = models.CharField("fondateurs", max_length=255)
    founded_year = models.PositiveSmallIntegerField(
        "année de création", null=True, blank=True, validators=[MinValueValidator(1990), MaxValueValidator(2100)]
    )
    website = models.URLField("site web", blank=True)
    linkedin = models.URLField(blank=True)
    x_url = models.URLField("X", blank=True)
    facebook = models.URLField(blank=True)
    contact_email = models.EmailField("email professionnel", blank=True)
    contact_phone = models.CharField("téléphone professionnel", max_length=30, blank=True)
    is_verified = models.BooleanField("vérifiée", default=False)
    articles = models.ManyToManyField(Article, verbose_name="articles et interviews", blank=True, related_name="startups")

    class Meta(Submission.Meta):
        verbose_name = "startup"
