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
