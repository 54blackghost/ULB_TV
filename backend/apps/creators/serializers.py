from rest_framework import serializers

from apps.core.viewsets import SubmissionSerializer

from .models import CreatorProfile, CreatorProject

SUMMARY = [
    "id", "name", "slug", "photo", "headline", "country", "country_name", "field", "field_name", "is_featured", "status",
]  # fmt: skip


class CreatorProjectSerializer(serializers.ModelSerializer):
    class Meta:
        model = CreatorProject
        fields = ["id", "title", "description", "url", "image", "position"]


class CreatorSerializer(SubmissionSerializer):
    country_name = serializers.CharField(source="get_country_display", read_only=True)
    field_name = serializers.CharField(source="get_field_display", read_only=True)
    skills = serializers.ListField(
        child=serializers.CharField(max_length=40), max_length=20, required=False, allow_empty=True
    )
    projects = CreatorProjectSerializer(many=True, read_only=True)

    class Meta:
        model = CreatorProfile
        fields = [
            *SUMMARY, "bio", "skills", "achievements", "portfolio_url", "website", "linkedin", "github",
            "x_url", "youtube", "projects", "status", "review_note", "created_at",
        ]  # fmt: skip
        read_only_fields = ["status", "review_note"]

    def validate_skills(self, skills):
        return list(dict.fromkeys(skill.strip() for skill in skills if skill.strip()))


class CreatorListSerializer(CreatorSerializer):
    class Meta(CreatorSerializer.Meta):
        fields = SUMMARY
