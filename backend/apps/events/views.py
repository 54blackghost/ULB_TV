import django_filters
from django.db.models import Q
from django.utils import timezone

from apps.accounts.roles import Capability
from apps.core.viewsets import SubmissionViewSet

from .models import Event
from .serializers import EventListSerializer, EventSerializer


class EventFilter(django_filters.FilterSet):
    period = django_filters.ChoiceFilter(
        choices=[("upcoming", "À venir"), ("past", "Passés")], method="filter_period", label="période"
    )
    starts_after = django_filters.DateFilter(field_name="starts_at", lookup_expr="date__gte")
    starts_before = django_filters.DateFilter(field_name="starts_at", lookup_expr="date__lte")

    class Meta:
        model = Event
        fields = ["kind", "country", "is_online", "is_featured", "status"]

    def filter_period(self, queryset, name, value):
        now = timezone.now()
        if value == "upcoming":
            return queryset.filter(ends_at__gte=now).order_by("starts_at")
        return queryset.filter(Q(ends_at__lt=now)).order_by("-starts_at")


class EventViewSet(SubmissionViewSet):
    """Agenda. `period=upcoming|past`, ou plage `starts_after`/`starts_before` pour le calendrier."""

    queryset = Event.objects.prefetch_related("coverage")
    serializer_class = EventSerializer
    list_serializer_class = EventListSerializer
    manage_capability = Capability.EVENTS_MANAGE
    public_path = "/evenements"
    filterset_class = EventFilter
    search_fields = ["name", "description", "organizer", "city"]
    ordering_fields = ["starts_at", "created_at"]
