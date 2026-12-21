from django.db import transaction
from rest_framework import serializers

from apps.blogs.models import Author
from apps.core.fields import PERSON, SummaryField

from .models import LearningPath, PathStep, Resource

SUMMARY = [
    "id", "title", "slug", "kind", "topic", "level", "cover", "duration_minutes", "author",
    "published_at", "is_featured", "completed",
]  # fmt: skip


class ResourceSerializer(serializers.ModelSerializer):
    author = SummaryField(queryset=Author.objects.all(), summary=PERSON, required=False, allow_null=True)
    player = serializers.JSONField(read_only=True)
    completed = serializers.SerializerMethodField()

    class Meta:
        model = Resource
        fields = [*SUMMARY, "description", "body", "video_url", "player", "file", "status", "view_count"]

    def get_completed(self, resource) -> bool:
        return resource.pk in self.context.get("completed_ids", set())

    def validate(self, attrs):
        def current(field):
            return attrs.get(field, getattr(self.instance, field, None))

        kind = current("kind")
        if kind == Resource.Kind.VIDEO and not current("video_url"):
            raise serializers.ValidationError({"video_url": "Une ressource vidéo a besoin d'un lien vidéo."})
        if kind == Resource.Kind.DOWNLOAD and not current("file"):
            raise serializers.ValidationError({"file": "Ajoutez le fichier à télécharger."})
        return attrs


class ResourceListSerializer(ResourceSerializer):
    class Meta(ResourceSerializer.Meta):
        fields = SUMMARY


class LearningPathSerializer(serializers.ModelSerializer):
    steps = serializers.SerializerMethodField()
    resource_slugs = serializers.ListField(
        child=serializers.SlugField(), write_only=True, required=False, help_text="Ressources, dans l'ordre."
    )
    progress = serializers.SerializerMethodField(help_text="Ressources terminées sur le total.")

    class Meta:
        model = LearningPath
        fields = [
            "id", "title", "slug", "description", "topic", "level", "cover", "steps", "resource_slugs",
            "progress", "status", "published_at", "is_featured",
        ]  # fmt: skip

    def visible_resources(self, path):
        resources = [step.resource for step in path.steps.all()]
        if self.context.get("is_manager"):
            return resources
        return [r for r in resources if r.status == Resource.Status.PUBLISHED and r.published_at]

    def get_steps(self, path) -> list[dict]:
        return ResourceListSerializer(self.visible_resources(path), many=True, context=self.context).data

    def get_progress(self, path) -> dict:
        resources = self.visible_resources(path)
        done = sum(1 for r in resources if r.pk in self.context.get("completed_ids", set()))
        return {"completed": done, "total": len(resources)}

    def validate_resource_slugs(self, slugs):
        if len(set(slugs)) != len(slugs):
            raise serializers.ValidationError("Une ressource apparaît deux fois.")
        found = Resource.objects.in_bulk(slugs, field_name="slug")
        missing = [slug for slug in slugs if slug not in found]
        if missing:
            raise serializers.ValidationError(f"Ressources inconnues : {', '.join(missing)}.")
        return [found[slug] for slug in slugs]

    @transaction.atomic
    def save(self, **kwargs):
        resources = self.validated_data.pop("resource_slugs", None)
        path = super().save(**kwargs)
        if resources is not None:
            path.steps.all().delete()
            PathStep.objects.bulk_create(
                PathStep(path=path, resource=resource, position=index) for index, resource in enumerate(resources)
            )
        return path
