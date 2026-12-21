from django.db import models


class DailyViews(models.Model):
    """Lectures par jour et par type de contenu."""

    date = models.DateField()
    content = models.CharField("contenu", max_length=40)
    views = models.PositiveIntegerField("vues", default=0)

    class Meta:
        verbose_name = "vues quotidiennes"
        verbose_name_plural = "vues quotidiennes"
        ordering = ["-date", "content"]
        constraints = [
            models.UniqueConstraint(fields=["date", "content"], name="daily_views_unique"),
        ]

    def __str__(self):
        return f"{self.date} {self.content} : {self.views}"
