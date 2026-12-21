import django_filters
from drf_spectacular.utils import extend_schema
from rest_framework.decorators import action
from rest_framework.response import Response

from apps.accounts.roles import Capability
from apps.core.related import related_ids
from apps.core.viewsets import PublishedContentViewSet

from .models import Video
from .serializers import VideoListSerializer, VideoSerializer


class VideoFilter(django_filters.FilterSet):
    category = django_filters.CharFilter(field_name="category__slug")
    tag = django_filters.CharFilter(field_name="tags__slug")
    presenter = django_filters.CharFilter(field_name="presenter__slug")
    featured = django_filters.BooleanFilter(field_name="is_featured")

    class Meta:
        model = Video
        fields = ["category", "tag", "presenter", "featured", "format", "status"]


class VideoViewSet(PublishedContentViewSet):
    queryset = Video.objects.select_related("category", "presenter").prefetch_related("tags")
    serializer_class = VideoSerializer
    list_serializer_class = VideoListSerializer
    manage_capability = Capability.VIDEOS_MANAGE
    filterset_class = VideoFilter
    search_fields = ["title", "description", "presenter__name", "tags__name"]

    @extend_schema(responses=VideoListSerializer(many=True))
    @action(detail=True, pagination_class=None, filter_backends=[])
    def related(self, request, slug=None):
        """Vidéos recommandées : même catégorie ou tags communs."""
        video = self.get_object()
        ids = related_ids(Video.objects.published(), video)
        found = self.queryset.in_bulk(ids)
        videos = [found[pk] for pk in ids if pk in found]
        return Response(VideoListSerializer(videos, many=True, context=self.get_serializer_context()).data)
