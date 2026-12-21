from django.db.models import Prefetch
from drf_spectacular.utils import extend_schema
from rest_framework import status
from rest_framework.decorators import action
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.accounts.roles import Capability
from apps.core.viewsets import PublishedContentViewSet

from .models import Completion, LearningPath, PathStep, Resource
from .serializers import LearningPathSerializer, ResourceListSerializer, ResourceSerializer


class ProgressContextMixin:
    def get_serializer_context(self):
        context = super().get_serializer_context()
        user = self.request.user
        context["is_manager"] = self.is_manager
        context["completed_ids"] = (
            set(Completion.objects.filter(user=user).values_list("resource_id", flat=True))
            if user.is_authenticated
            else set()
        )
        return context


class ResourceViewSet(ProgressContextMixin, PublishedContentViewSet):
    queryset = Resource.objects.select_related("author")
    serializer_class = ResourceSerializer
    list_serializer_class = ResourceListSerializer
    manage_capability = Capability.LEARNING_MANAGE
    filterset_fields = ["kind", "topic", "level", "is_featured", "status"]
    search_fields = ["title", "description", "body"]

    def get_permissions(self):
        if self.action == "complete":
            return [IsAuthenticated()]
        return super().get_permissions()

    @extend_schema(methods=["PUT", "DELETE"], request=None, responses={204: None})
    @action(detail=True, methods=["put", "delete"])
    def complete(self, request, slug=None):
        """Marque la ressource comme terminée (PUT) ou non terminée (DELETE)."""
        resource = self.get_object()
        if request.method == "DELETE":
            Completion.objects.filter(user=request.user, resource=resource).delete()
        else:
            Completion.objects.get_or_create(user=request.user, resource=resource)
        return Response(status=status.HTTP_204_NO_CONTENT)


class LearningPathViewSet(ProgressContextMixin, PublishedContentViewSet):
    queryset = LearningPath.objects.prefetch_related(
        Prefetch("steps", queryset=PathStep.objects.select_related("resource__author"))
    )
    serializer_class = LearningPathSerializer
    manage_capability = Capability.LEARNING_MANAGE
    filterset_fields = ["topic", "level", "is_featured", "status"]
    search_fields = ["title", "description"]
