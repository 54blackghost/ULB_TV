from django.db import models
from django.db.models import F, Q

from apps.blogs.models import Article
from apps.core.countries import COUNTRIES
from apps.core.models import Submission
from apps.core.validators import validate_image


class Event(Submission):
    class Kind(models.TextChoices):
        CONFERENCE = "conference", "Conférence"
        HACKATHON = "hackathon", "Hackathon"
        WEBINAR = "webinar", "Webinaire"
        WORKSHOP = "workshop", "Atelier"
        FAIR = "fair", "Salon"
        MEETUP = "meetup", "Meetup"

    kind = models.CharField("type", max_length=12, choices=Kind.choices, db_index=True)
    description = models.TextField()
    poster = models.ImageField("affiche", upload_to="events/", blank=True, validators=[validate_image])
    organizer = models.CharField("organisateur", max_length=160)
    starts_at = models.DateTimeField("début", db_index=True)
    ends_at = models.DateTimeField("fin")
    is_online = models.BooleanField("en ligne", default=False)
    venue = models.CharField("lieu", max_length=200, blank=True)
    city = models.CharField("ville", max_length=80, blank=True)
    country = models.CharField("pays", max_length=2, choices=COUNTRIES, blank=True, db_index=True)
    registration_url = models.URLField("lien d'inscription", blank=True)
    coverage = models.ManyToManyField(Article, verbose_name="couverture médiatique", blank=True, related_name="events")

    class Meta(Submission.Meta):
        verbose_name = "événement"
        ordering = ["starts_at"]
        constraints = [
            models.CheckConstraint(
                condition=Q(ends_at__gte=F("starts_at")),
                name="event_ends_after_start",
                violation_error_message="La fin doit suivre le début.",
            ),
            models.CheckConstraint(
                condition=Q(is_online=True) | ~Q(city=""),
                name="event_place_required",
                violation_error_message="Indiquez la ville d'un événement en présentiel.",
            ),
        ]
