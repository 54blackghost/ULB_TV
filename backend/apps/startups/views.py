from apps.accounts.roles import Capability
from apps.core.viewsets import SubmissionViewSet

from .models import Startup
from .serializers import StartupListSerializer, StartupSerializer


class StartupViewSet(SubmissionViewSet):
    """Annuaire des startups. Filtres : country (code ISO), sector, is_verified, is_featured."""

    queryset = Startup.objects.prefetch_related("articles")
    serializer_class = StartupSerializer
    list_serializer_class = StartupListSerializer
    manage_capability = Capability.STARTUPS_MANAGE
    public_path = "/startups"
    filterset_fields = ["country", "sector", "is_verified", "is_featured", "status"]
    search_fields = ["name", "tagline", "description", "founders", "city"]
    ordering = ["-is_featured", "name"]
