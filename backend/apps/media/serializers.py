from rest_framework import serializers

from apps.blogs.models import Author
from apps.categories.models import Category, Tag
from apps.core.fields import PERSON, SummaryField

from .models import Video

VIDEO_SUMMARY = [
    "id", "title", "slug", "thumbnail_url", "duration_seconds", "format", "category",
    "presenter", "published_at", "is_featured", "is_sponsored", "sponsor_name", "view_count",
]  # fmt: skip


class VideoSerializer(serializers.ModelSerializer):
    category = SummaryField(queryset=Category.objects.all())
    tags = SummaryField(queryset=Tag.objects.all(), many=True, required=False)
    presenter = SummaryField(queryset=Author.objects.all(), summary=PERSON, required=False, allow_null=True)
    player = serializers.JSONField(read_only=True)
    thumbnail_url = serializers.SerializerMethodField()

    class Meta:
        model = Video
        fields = [
            *VIDEO_SUMMARY, "description", "video_url", "player", "thumbnail", "tags", "status", "updated_at",
        ]  # fmt: skip
        extra_kwargs = {"thumbnail": {"write_only": True}}

    def get_thumbnail_url(self, video) -> str | None:
        if video.thumbnail:
            return self.context["request"].build_absolute_uri(video.thumbnail.url)
        return video.fallback_thumbnail

    def validate(self, attrs):
        def current(field):
            return attrs.get(field, getattr(self.instance, field, None))

        if current("is_sponsored") and not current("sponsor_name"):
            raise serializers.ValidationError({"sponsor_name": "Une vidéo sponsorisée doit nommer son sponsor."})
        return attrs


class VideoListSerializer(VideoSerializer):
    class Meta(VideoSerializer.Meta):
        fields = VIDEO_SUMMARY
