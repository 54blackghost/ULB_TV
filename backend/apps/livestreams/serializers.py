from rest_framework import serializers

from apps.blogs.models import Author
from apps.categories.models import Category
from apps.core.fields import PERSON, SummaryField

from .models import Livestream


class LivestreamSerializer(serializers.ModelSerializer):
    presenter = SummaryField(queryset=Author.objects.all(), summary=PERSON, required=False, allow_null=True)
    category = SummaryField(queryset=Category.objects.all(), required=False, allow_null=True)
    player = serializers.JSONField(read_only=True)
    has_replay = serializers.SerializerMethodField()

    class Meta:
        model = Livestream
        fields = [
            "id", "title", "slug", "description", "cover", "presenter", "category", "state", "starts_at",
            "ended_at", "stream_url", "replay_url", "player", "has_replay", "status", "published_at",
            "is_featured", "view_count",
        ]  # fmt: skip
        read_only_fields = ["state", "ended_at"]

    def get_has_replay(self, live) -> bool:
        return live.state == Livestream.State.ENDED and bool(live.replay_url)
