from rest_framework import serializers

from apps.blogs.models import Article
from apps.core.fields import SummaryField
from apps.core.viewsets import SubmissionSerializer

from .models import Event

SUMMARY = [
    "id", "name", "slug", "kind", "kind_name", "poster", "organizer", "starts_at", "ends_at",
    "is_online", "city", "country", "country_name", "is_featured", "status",
]  # fmt: skip


class EventSerializer(SubmissionSerializer):
    manager_only_fields = ["is_featured", "coverage"]
    kind_name = serializers.CharField(source="get_kind_display", read_only=True)
    country_name = serializers.CharField(source="get_country_display", read_only=True)
    coverage = SummaryField(
        queryset=Article.objects.all(), summary=("title", "slug", "cover"), many=True, required=False
    )

    class Meta:
        model = Event
        fields = [
            *SUMMARY, "description", "venue", "registration_url", "coverage", "status", "review_note", "created_at",
        ]  # fmt: skip
        read_only_fields = ["status", "review_note"]

    def validate(self, attrs):
        attrs = super().validate(attrs)

        def current(field):
            return attrs.get(field, getattr(self.instance, field, None))

        if current("starts_at") and current("ends_at") and current("ends_at") < current("starts_at"):
            raise serializers.ValidationError({"ends_at": "La fin doit suivre le début."})
        if not current("is_online") and not current("city"):
            raise serializers.ValidationError({"city": "Indiquez la ville d'un événement en présentiel."})
        return attrs

    def to_representation(self, event):
        data = super().to_representation(event)
        if "coverage" in data:  # seuls les articles en ligne sont montrés
            articles = list(event.coverage.all())
            data["coverage"] = [item for item, article in zip(data["coverage"], articles, strict=True) if article.is_public]
        return data


class EventListSerializer(EventSerializer):
    class Meta(EventSerializer.Meta):
        fields = SUMMARY
