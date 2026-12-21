from django.db.models import Q
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.blogs.models import Article
from apps.creators.models import CreatorProfile
from apps.events.models import Event
from apps.learning.models import Resource
from apps.media.models import Video
from apps.podcasts.models import PodcastEpisode, PodcastShow
from apps.startups.models import Startup

LIMIT = 5
MIN_LENGTH = 2


def matches(fields, query):
    condition = Q()
    for field in fields:
        condition |= Q(**{f"{field}__icontains": query})
    return condition


# (clé, requête des contenus publics, champs cherchés, titre, chemin public)
SOURCES = [
    ("articles", lambda: Article.objects.published(), ["title", "excerpt", "author__name"], "title", "/blog"),
    ("videos", lambda: Video.objects.published(), ["title", "description"], "title", "/videos"),
    (
        "podcasts",
        lambda: PodcastEpisode.objects.published().filter(show__in=PodcastShow.objects.published()),
        ["title", "description", "guests__name"],
        "title",
        "/podcasts/episodes",
    ),
    ("startups", lambda: Startup.objects.approved(), ["name", "tagline", "city"], "name", "/startups"),
    ("events", lambda: Event.objects.approved(), ["name", "organizer", "city"], "name", "/evenements"),
    ("creators", lambda: CreatorProfile.objects.approved(), ["name", "headline"], "name", "/createurs"),
    ("learning", lambda: Resource.objects.published(), ["title", "description"], "title", "/learning"),
]


class SearchResultSerializer(serializers.Serializer):
    title = serializers.CharField()
    slug = serializers.CharField()
    url = serializers.CharField()


class SearchView(APIView):
    """Recherche dans tous les contenus publics, groupée par type."""

    permission_classes = [AllowAny]

    @extend_schema(
        parameters=[OpenApiParameter("q", OpenApiTypes.STR, required=True)],
        responses={200: {"type": "object", "additionalProperties": {"type": "array"}}},
    )
    def get(self, request):
        query = request.query_params.get("q", "").strip()[:100]
        if len(query) < MIN_LENGTH:
            raise serializers.ValidationError({"q": f"Saisissez au moins {MIN_LENGTH} caractères."})
        results = {}
        for key, queryset, fields, title_field, path in SOURCES:
            rows = (
                queryset()
                .filter(matches(fields, query))
                .values(title_field, "slug")
                .distinct()[:LIMIT]
            )
            results[key] = [
                {"title": row[title_field], "slug": row["slug"], "url": f"{path}/{row['slug']}"} for row in rows
            ]
        return Response(results)
