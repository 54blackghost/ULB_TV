from rest_framework import serializers

from apps.blogs.models import Article
from apps.core.fields import SummaryField
from apps.core.viewsets import SubmissionSerializer

from .models import Startup

SUMMARY = [
    "id", "name", "slug", "tagline", "logo", "country", "country_name", "city", "sector",
    "sector_name", "is_verified", "is_featured", "status",
]  # fmt: skip


class StartupSerializer(SubmissionSerializer):
    manager_only_fields = ["is_featured", "is_verified", "articles"]
    country_name = serializers.CharField(source="get_country_display", read_only=True)
    sector_name = serializers.CharField(source="get_sector_display", read_only=True)
    articles = SummaryField(
        queryset=Article.objects.all(), summary=("title", "slug", "cover"), many=True, required=False
    )

    class Meta:
        model = Startup
        fields = [
            *SUMMARY, "description", "product", "cover", "founders", "founded_year", "website", "linkedin",
            "x_url", "facebook", "contact_email", "contact_phone", "articles", "status", "review_note", "created_at",
        ]  # fmt: skip
        read_only_fields = ["status", "review_note"]

    def to_representation(self, startup):
        data = super().to_representation(startup)
        if "articles" in data:  # seuls les articles en ligne sont montrés
            articles = list(startup.articles.all())
            data["articles"] = [item for item, article in zip(data["articles"], articles, strict=True) if article.is_public]
        return data


class StartupListSerializer(StartupSerializer):
    class Meta(StartupSerializer.Meta):
        fields = SUMMARY
