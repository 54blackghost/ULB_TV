from django.shortcuts import get_object_or_404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers, status
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.accounts.roles import Capability
from apps.core.viewsets import SubmissionViewSet

from .models import CreatorProfile
from .serializers import CreatorListSerializer, CreatorProjectSerializer, CreatorSerializer


class CreatorViewSet(SubmissionViewSet):
    """Talents africains. Un membre ne peut proposer qu'un seul profil."""

    queryset = CreatorProfile.objects.prefetch_related("projects")
    serializer_class = CreatorSerializer
    list_serializer_class = CreatorListSerializer
    manage_capability = Capability.CREATORS_MANAGE
    public_path = "/createurs"
    filterset_fields = ["country", "field", "is_featured", "status"]
    search_fields = ["name", "headline", "bio", "skills"]
    ordering = ["-is_featured", "name"]

    def perform_create(self, serializer):
        user = self.request.user
        if not self.is_manager and CreatorProfile.objects.filter(submitted_by=user).exists():
            raise serializers.ValidationError({"non_field_errors": ["Vous avez déjà proposé un profil."]})
        super().perform_create(serializer)

    @extend_schema(request=CreatorProjectSerializer, responses={201: CreatorProjectSerializer})
    @action(detail=True, methods=["post"])
    def projects(self, request, slug=None):
        """Ajoute un projet au profil (repasse en validation pour un membre)."""
        creator = self.get_object()
        serializer = CreatorProjectSerializer(data=request.data, context=self.get_serializer_context())
        serializer.is_valid(raise_exception=True)
        serializer.save(creator=creator)
        self.back_to_review(creator)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @extend_schema(
        request=None,
        responses={204: None},
        parameters=[OpenApiParameter("project_id", OpenApiTypes.INT, OpenApiParameter.PATH)],
    )
    @action(detail=True, methods=["delete"], url_path=r"projects/(?P<project_id>\d+)")
    def delete_project(self, request, slug=None, project_id=None):
        creator = self.get_object()
        get_object_or_404(creator.projects, pk=project_id).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    def back_to_review(self, creator):
        if not self.is_manager:
            creator.status = CreatorProfile.Status.PENDING
            creator.save(update_fields=["status", "updated_at"])
