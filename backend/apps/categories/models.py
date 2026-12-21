from django.db import models

from apps.core.models import TimeStampedModel
from apps.core.slugs import unique_slug


class Taxonomy(TimeStampedModel):
    """Classement partagé par tous les contenus (articles, vidéos, podcasts...)."""

    name = models.CharField("nom", max_length=80, unique=True)
    slug = models.SlugField(max_length=90, unique=True, blank=True)

    class Meta:
        abstract = True

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = unique_slug(self, self.name)
        super().save(*args, **kwargs)


class Category(Taxonomy):
    description = models.CharField(max_length=255, blank=True)
    position = models.PositiveSmallIntegerField("ordre d'affichage", default=0)
    is_active = models.BooleanField("active", default=True)

    class Meta:
        verbose_name = "catégorie"
        ordering = ["position", "name"]


class Tag(Taxonomy):
    class Meta:
        ordering = ["name"]
