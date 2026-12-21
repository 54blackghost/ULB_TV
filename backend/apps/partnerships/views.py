from django.db.models import ProtectedError
from rest_framework import serializers, viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.routers import SimpleRouter

from apps.accounts.roles import Capability
from apps.core.permissions import has_capability, read_only_or_capability
from apps.core.viewsets import InboxSerializer, InboxViewSet

from .models import Partner, PartnershipRequest

PUBLIC_FIELDS = ["kind", "name", "email", "phone", "company", "budget", "message", "website"]


class PartnershipRequestSerializer(InboxSerializer):
    company = serializers.CharField(max_length=160)

    class Meta:
        model = PartnershipRequest
        fields = PUBLIC_FIELDS


class PartnershipRequestManageSerializer(serializers.ModelSerializer):
    partner = serializers.SlugRelatedField(slug_field="slug", queryset=Partner.objects.all(), required=False, allow_null=True)

    class Meta:
        model = PartnershipRequest
        fields = ["id", *PUBLIC_FIELDS[:-1], "status", "internal_note", "partner", "created_at"]
        read_only_fields = PUBLIC_FIELDS[:-1]


class PartnershipRequestViewSet(InboxViewSet):
    queryset = PartnershipRequest.objects.select_related("partner")
    serializer_class = PartnershipRequestSerializer
    manage_serializer_class = PartnershipRequestManageSerializer
    manage_capability = Capability.REQUESTS_MANAGE
    filterset_fields = ["kind", "status"]


class PartnerSerializer(serializers.ModelSerializer):
    class Meta:
        model = Partner
        fields = [
            "id", "name", "slug", "logo", "website", "description", "contact_name", "contact_email",
            "is_public", "position",
        ]  # fmt: skip
        read_only_fields = ["slug"]

    def to_representation(self, partner):
        data = super().to_representation(partner)
        view = self.context.get("view")
        if not (view and view.is_manager):  # les coordonnées restent internes
            for field in ["contact_name", "contact_email", "is_public", "position"]:
                data.pop(field)
        return data


class PartnerViewSet(viewsets.ModelViewSet):
    """Partenaires. Le public ne voit que ceux marqués « affiché sur le site »."""

    serializer_class = PartnerSerializer
    permission_classes = [read_only_or_capability(Capability.REQUESTS_MANAGE)]
    lookup_field = "slug"
    search_fields = ["name"]

    @property
    def is_manager(self):
        return has_capability(self.request.user, Capability.REQUESTS_MANAGE) or has_capability(
            self.request.user, Capability.ADS_MANAGE
        )

    def get_queryset(self):
        queryset = Partner.objects.all()
        return queryset if self.is_manager else queryset.filter(is_public=True)

    def perform_destroy(self, partner):
        try:
            partner.delete()
        except ProtectedError as exc:
            raise ValidationError({"non_field_errors": ["Ce partenaire a des campagnes : il ne peut pas être supprimé."]}) from exc


router = SimpleRouter()
router.register("partnerships/requests", PartnershipRequestViewSet, basename="partnership-request")
router.register("partners", PartnerViewSet, basename="partner")
