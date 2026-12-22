from django.db import connection
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import generics, serializers
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.roles import Capability

from .models import SiteSettings
from .permissions import read_only_or_capability
from .serializers import SiteSettingsSerializer


class HealthView(APIView):
    """Vérifie que l'API répond et que la base de données est joignable."""

    authentication_classes = []
    permission_classes = [AllowAny]
    throttle_classes = []

    @extend_schema(
        responses=inline_serializer("Health", {"status": serializers.CharField()}),
    )
    def get(self, request):
        with connection.cursor() as cursor:
            cursor.execute("SELECT 1")
        return Response({"status": "ok"})


class SiteSettingsView(generics.RetrieveUpdateAPIView):
    """Coordonnées et réseaux sociaux affichés sur le site."""

    serializer_class = SiteSettingsSerializer
    permission_classes = [read_only_or_capability(Capability.SETTINGS_MANAGE)]
    http_method_names = ["get", "patch", "head", "options"]

    def get_object(self):
        return SiteSettings.load()


class ChoicesView(APIView):
    """Listes de choix des formulaires et des filtres, pour ne pas les recopier côté site."""

    authentication_classes = []
    permission_classes = [AllowAny]

    @extend_schema(responses={200: {"type": "object", "additionalProperties": {"type": "array"}}})
    def get(self, request):
        from apps.accounts.roles import Role
        from apps.advertising.models import AdCampaign
        from apps.blogs.models import ArticleReaction
        from apps.comments.models import CommentReport
        from apps.contact.models import ContactRequest
        from apps.creators.models import CreatorProfile
        from apps.events.models import Event
        from apps.learning.models import Level, Resource, Topic
        from apps.media.models import Video
        from apps.partnerships.models import PartnershipRequest
        from apps.startups.models import Startup

        from .countries import COUNTRIES

        sets = {
            "countries": COUNTRIES,
            "startup_sectors": Startup.Sector.choices,
            "event_kinds": Event.Kind.choices,
            "creator_fields": CreatorProfile.Field.choices,
            "learning_topics": Topic.choices,
            "learning_levels": Level.choices,
            "resource_kinds": Resource.Kind.choices,
            "video_formats": Video.Format.choices,
            "contact_kinds": ContactRequest.Kind.choices,
            "partnership_kinds": PartnershipRequest.Kind.choices,
            "report_reasons": CommentReport.Reason.choices,
            "reaction_kinds": ArticleReaction.Kind.choices,
            "ad_placements": AdCampaign.Placement.choices,
            "ad_formats": AdCampaign.Format.choices,
            "roles": Role.choices,
        }
        return Response({key: [{"value": v, "label": str(label)} for v, label in values] for key, values in sets.items()})
