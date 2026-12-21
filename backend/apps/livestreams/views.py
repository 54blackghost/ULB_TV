from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework.decorators import action
from rest_framework.exceptions import APIException

from apps.accounts.roles import Capability
from apps.core.permissions import capability_required
from apps.core.viewsets import PublishedContentViewSet

from .models import Livestream
from .serializers import LivestreamSerializer

State = Livestream.State


class StateConflict(APIException):
    status_code = 409
    default_code = "conflict"


class LivestreamViewSet(PublishedContentViewSet):
    """Directs. Filtre `state` : scheduled (à venir), live (en cours), ended (rediffusions)."""

    queryset = Livestream.objects.select_related("presenter", "category")
    serializer_class = LivestreamSerializer
    manage_capability = Capability.LIVES_MANAGE
    filterset_fields = ["state", "is_featured", "status"]
    search_fields = ["title", "description", "presenter__name"]
    ordering_fields = ["starts_at", "view_count"]
    ordering = ["starts_at"]

    def get_permissions(self):
        if self.action in {"start", "end", "cancel"}:
            return [capability_required(self.manage_capability)()]
        return super().get_permissions()

    def change_state(self, allowed_from, new_state, **fields):
        live = self.get_object()
        if live.state not in allowed_from:
            raise StateConflict(f"Action impossible : le direct est « {live.get_state_display()} ».")
        live.state = new_state
        for name, value in fields.items():
            setattr(live, name, value)
        live.save(update_fields=["state", "updated_at", *fields])
        return self.retrieve(self.request)

    @extend_schema(request=None)
    @action(detail=True, methods=["post"])
    def start(self, request, slug=None):
        """Passe le direct à « En direct »."""
        return self.change_state({State.SCHEDULED}, State.LIVE)

    @extend_schema(request=None)
    @action(detail=True, methods=["post"])
    def end(self, request, slug=None):
        """Termine le direct ; la rediffusion devient disponible."""
        return self.change_state({State.LIVE}, State.ENDED, ended_at=timezone.now())

    @extend_schema(request=None)
    @action(detail=True, methods=["post"])
    def cancel(self, request, slug=None):
        return self.change_state({State.SCHEDULED}, State.CANCELLED)
