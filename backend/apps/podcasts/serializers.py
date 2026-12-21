from rest_framework import serializers

from apps.blogs.models import Author
from apps.categories.models import Category
from apps.core.fields import PERSON, SummaryField

from .models import PodcastEpisode, PodcastGuest, PodcastShow

LINKS = ["spotify_url", "apple_podcasts_url", "youtube_url"]


def absolute(serializer, file):
    return serializer.context["request"].build_absolute_uri(file.url) if file else None


class PodcastGuestSerializer(serializers.ModelSerializer):
    class Meta:
        model = PodcastGuest
        fields = ["id", "name", "slug", "job_title", "bio", "avatar", "website"]
        read_only_fields = ["slug"]


class PodcastShowSerializer(serializers.ModelSerializer):
    category = SummaryField(queryset=Category.objects.all())
    hosts = SummaryField(queryset=Author.objects.all(), summary=PERSON, many=True, required=False)
    episode_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = PodcastShow
        fields = [
            "id", "title", "slug", "description", "cover", "category", "hosts", *LINKS,
            "status", "published_at", "is_featured", "episode_count",
        ]  # fmt: skip


class PodcastEpisodeSerializer(serializers.ModelSerializer):
    show = SummaryField(queryset=PodcastShow.objects.all(), summary=("title", "slug", "cover"))
    guests = SummaryField(
        queryset=PodcastGuest.objects.all(), summary=("name", "slug", "job_title", "avatar"), many=True, required=False
    )
    audio = serializers.SerializerMethodField(help_text="Adresse à donner au lecteur audio.")
    cover_url = serializers.SerializerMethodField()

    class Meta:
        model = PodcastEpisode
        fields = [
            "id", "title", "slug", "description", "show", "season", "number", "cover", "cover_url",
            "audio", "audio_file", "audio_url", "duration_seconds", "guests", *LINKS,
            "status", "published_at", "is_featured", "view_count",
        ]  # fmt: skip
        extra_kwargs = {"audio_file": {"write_only": True}, "cover": {"write_only": True}}

    def get_audio(self, episode) -> str | None:
        return absolute(self, episode.audio_file) or episode.audio_url or None

    def get_cover_url(self, episode) -> str | None:
        return absolute(self, episode.cover) or absolute(self, episode.show.cover)

    def validate(self, attrs):
        def current(field):
            return attrs.get(field, getattr(self.instance, field, None))

        if current("status") == "published" and not (current("audio_file") or current("audio_url")):
            raise serializers.ValidationError({"audio_file": "Ajoutez un fichier audio ou un lien audio."})
        return attrs
