import django_filters
from django.db.models import Count, ProtectedError, Q
from django.utils import timezone
from rest_framework import viewsets
from rest_framework.exceptions import ValidationError

from apps.accounts.roles import Capability
from apps.core.permissions import read_only_or_capability
from apps.core.viewsets import PublishedContentViewSet

from .models import PodcastEpisode, PodcastGuest, PodcastShow
from .serializers import PodcastEpisodeSerializer, PodcastGuestSerializer, PodcastShowSerializer


class ProtectedDeleteMixin:
    protected_message = "Ce contenu est utilisé ailleurs : archivez-le plutôt."

    def perform_destroy(self, instance):
        try:
            instance.delete()
        except ProtectedError as exc:
            raise ValidationError({"non_field_errors": [self.protected_message]}) from exc


class PodcastShowViewSet(ProtectedDeleteMixin, PublishedContentViewSet):
    queryset = PodcastShow.objects.select_related("category").prefetch_related("hosts")
    serializer_class = PodcastShowSerializer
    manage_capability = Capability.PODCASTS_MANAGE
    filterset_fields = ["category__slug", "is_featured", "status"]
    search_fields = ["title", "description", "hosts__name"]
    protected_message = "Cette émission contient des épisodes : archivez-la plutôt."

    def get_queryset(self):
        live = Q(episodes__status="published", episodes__published_at__lte=timezone.now())
        return super().get_queryset().annotate(episode_count=Count("episodes", filter=live, distinct=True))


class EpisodeFilter(django_filters.FilterSet):
    show = django_filters.CharFilter(field_name="show__slug")
    guest = django_filters.CharFilter(field_name="guests__slug")
    category = django_filters.CharFilter(field_name="show__category__slug")

    class Meta:
        model = PodcastEpisode
        fields = ["show", "guest", "category", "season", "is_featured", "status"]


class PodcastEpisodeViewSet(PublishedContentViewSet):
    queryset = PodcastEpisode.objects.select_related("show").prefetch_related("guests")
    serializer_class = PodcastEpisodeSerializer
    manage_capability = Capability.PODCASTS_MANAGE
    filterset_class = EpisodeFilter
    search_fields = ["title", "description", "guests__name", "show__title"]

    def get_queryset(self):
        queryset = super().get_queryset()
        if self.is_manager and (self.action != "list" or self.wants_management_scope):
            return queryset
        # Un épisode n'est visible que si son émission l'est aussi.
        return queryset.filter(show__in=PodcastShow.objects.published())


class PodcastGuestViewSet(ProtectedDeleteMixin, viewsets.ModelViewSet):
    queryset = PodcastGuest.objects.all()
    serializer_class = PodcastGuestSerializer
    permission_classes = [read_only_or_capability(Capability.PODCASTS_MANAGE)]
    lookup_field = "slug"
    search_fields = ["name", "job_title"]
