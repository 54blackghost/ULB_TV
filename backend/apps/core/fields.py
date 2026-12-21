from drf_spectacular.extensions import OpenApiSerializerFieldExtension
from rest_framework import serializers

PERSON = ("name", "slug", "job_title", "avatar")


class SummaryField(serializers.SlugRelatedField):
    """Relation écrite par slug et lue comme un petit objet.

    Écriture : "startups" ; lecture : {"name": "Startups", "slug": "startups"}.
    """

    def __init__(self, *, summary=("name", "slug"), **kwargs):
        self.summary = summary
        kwargs.setdefault("slug_field", "slug")
        super().__init__(**kwargs)

    def to_representation(self, obj):
        request = self.context.get("request")
        data = {}
        for name in self.summary:
            value = getattr(obj, name)
            if hasattr(value, "storage"):  # fichier ou image
                url = value.url if value else None
                value = request.build_absolute_uri(url) if (url and request) else url
            data[name] = value
        return data

    # RelatedField indexe ses choix par représentation : un dict n'est pas hachable.
    def get_choices(self, cutoff=None):
        return {}


class SummaryFieldExtension(OpenApiSerializerFieldExtension):
    target_class = "apps.core.fields.SummaryField"

    def map_serializer_field(self, auto_schema, direction):
        if direction == "request":
            return {"type": "string", "description": "Slug"}
        properties = {name: {"type": "string", "nullable": True} for name in self.target.summary}
        return {"type": "object", "properties": properties}
