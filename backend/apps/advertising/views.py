import random

from django.db.models import F
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import APIException
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.routers import SimpleRouter

from apps.accounts.roles import Capability
from apps.analytics.services import is_new_visit
from apps.core.embeds import player_for
from apps.core.permissions import capability_required
from apps.partnerships.models import Partner

from .models import AdCampaign, AdDailyStat

Status = AdCampaign.Status
# Toute modification du visuel ou du lien d'une campagne validée exige une nouvelle validation.
CREATIVE_FIELDS = {"format", "placement", "headline", "image", "video_url", "target_url"}


class Conflict(APIException):
    status_code = 409
    default_code = "conflict"


class AdCampaignSerializer(serializers.ModelSerializer):
    advertiser = serializers.SlugRelatedField(slug_field="slug", queryset=Partner.objects.all())
    ctr = serializers.SerializerMethodField(help_text="Taux de clic, en %.")

    class Meta:
        model = AdCampaign
        fields = [
            "id", "name", "advertiser", "format", "placement", "headline", "image", "video_url", "target_url",
            "starts_on", "ends_on", "status", "budget", "impressions", "clicks", "ctr", "created_at",
        ]  # fmt: skip
        read_only_fields = ["status"]

    def get_ctr(self, campaign) -> float:
        return round(100 * campaign.clicks / campaign.impressions, 2) if campaign.impressions else 0.0

    def validate(self, attrs):
        def current(field):
            return attrs.get(field, getattr(self.instance, field, None))

        if current("starts_on") and current("ends_on") and current("ends_on") < current("starts_on"):
            raise serializers.ValidationError({"ends_on": "La fin doit suivre le début."})
        if current("format") == AdCampaign.Format.VIDEO and not current("video_url"):
            raise serializers.ValidationError({"video_url": "Une campagne vidéo a besoin d'un lien vidéo."})
        if current("format") != AdCampaign.Format.VIDEO and not current("image"):
            raise serializers.ValidationError({"image": "Ajoutez le visuel de la campagne."})
        return attrs

    def update(self, campaign, validated_data):
        if campaign.status == Status.APPROVED and CREATIVE_FIELDS & validated_data.keys():
            validated_data["status"] = Status.PENDING
        return super().update(campaign, validated_data)


class PublicAdSerializer(serializers.ModelSerializer):
    """Ce que voit le visiteur : jamais le budget ni les statistiques."""

    advertiser = serializers.CharField(source="advertiser.name")
    player = serializers.SerializerMethodField()

    class Meta:
        model = AdCampaign
        fields = ["id", "advertiser", "format", "placement", "headline", "image", "player", "target_url"]

    def get_player(self, campaign) -> dict | None:
        return player_for(campaign.video_url) if campaign.video_url else None


class AdCampaignViewSet(viewsets.ModelViewSet):
    """Campagnes. Une publicité n'est diffusée qu'une fois validée et pendant sa période."""

    queryset = AdCampaign.objects.select_related("advertiser")
    serializer_class = AdCampaignSerializer
    filterset_fields = ["status", "placement", "format", "advertiser__slug"]
    search_fields = ["name", "advertiser__name"]
    ordering_fields = ["starts_on", "impressions", "clicks"]

    def get_permissions(self):
        if self.action in {"serve", "impression", "click"}:
            return [AllowAny()]
        return [capability_required(Capability.ADS_MANAGE)()]

    def get_object(self):
        if self.action in {"impression", "click"}:  # le public n'atteint que les campagnes en ligne
            self.queryset = AdCampaign.objects.live()
        return super().get_object()

    def transition(self, allowed, new_status):
        campaign = self.get_object()
        if campaign.status not in allowed:
            raise Conflict(f"Action impossible : la campagne est « {campaign.get_status_display()} ».")
        campaign.status = new_status
        campaign.save(update_fields=["status", "updated_at"])
        return Response(self.get_serializer(campaign).data)

    @extend_schema(request=None)
    @action(detail=True, methods=["post"])
    def submit(self, request, pk=None):
        return self.transition({Status.DRAFT, Status.REJECTED}, Status.PENDING)

    @extend_schema(request=None)
    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        return self.transition({Status.PENDING, Status.PAUSED}, Status.APPROVED)

    @extend_schema(request=None)
    @action(detail=True, methods=["post"])
    def reject(self, request, pk=None):
        return self.transition({Status.PENDING}, Status.REJECTED)

    @extend_schema(request=None)
    @action(detail=True, methods=["post"])
    def pause(self, request, pk=None):
        return self.transition({Status.APPROVED}, Status.PAUSED)

    @action(detail=True, pagination_class=None, filter_backends=[])
    def stats(self, request, pk=None):
        """Affichages et clics par jour."""
        stats = self.get_object().daily_stats.values("date", "impressions", "clicks")
        return Response(list(stats))

    @extend_schema(
        parameters=[OpenApiParameter("placement", OpenApiTypes.STR, enum=list(AdCampaign.Placement.values), required=True)],
        responses={200: PublicAdSerializer, 204: None},
    )
    @action(detail=False, pagination_class=None, filter_backends=[])
    def serve(self, request):
        """Une campagne en ligne pour cet emplacement, ou 204 s'il n'y en a pas."""
        placement = request.query_params.get("placement")
        if placement not in AdCampaign.Placement.values:
            raise serializers.ValidationError({"placement": "Emplacement inconnu."})
        candidates = list(AdCampaign.objects.live(placement).select_related("advertiser"))
        if not candidates:
            return Response(status=status.HTTP_204_NO_CONTENT)
        return Response(PublicAdSerializer(random.choice(candidates), context=self.get_serializer_context()).data)

    def count(self, field):
        campaign = self.get_object()
        if is_new_visit(self.request, f"ad-{field}:{campaign.pk}"):
            AdCampaign.objects.filter(pk=campaign.pk).update(**{field: F(field) + 1})
            day, _ = AdDailyStat.objects.get_or_create(campaign=campaign, date=timezone.localdate())
            AdDailyStat.objects.filter(pk=day.pk).update(**{field: F(field) + 1})
        return Response(status=status.HTTP_204_NO_CONTENT)

    @extend_schema(request=None, responses={204: None})
    @action(detail=True, methods=["post"])
    def impression(self, request, pk=None):
        """Compte un affichage (une fois par visiteur et par heure)."""
        return self.count("impressions")

    @extend_schema(request=None, responses={204: None})
    @action(detail=True, methods=["post"])
    def click(self, request, pk=None):
        """Compte un clic (une fois par visiteur et par heure)."""
        return self.count("clicks")


router = SimpleRouter()
# « promotions » plutôt que « ads » : les bloqueurs de publicité filtrent ce mot dans les adresses.
router.register("promotions", AdCampaignViewSet, basename="promotion")
