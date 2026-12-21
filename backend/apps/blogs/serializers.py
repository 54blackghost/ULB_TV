from rest_framework import serializers

from apps.accounts.roles import Capability
from apps.categories.models import Category, Tag
from apps.core.permissions import has_capability

from .models import Article, ArticleImage, ArticleReaction, Author


class AuthorSerializer(serializers.ModelSerializer):
    class Meta:
        model = Author
        fields = ["id", "name", "slug", "job_title", "bio", "avatar", "website", "linkedin"]
        read_only_fields = ["slug"]


class AuthorSummarySerializer(serializers.ModelSerializer):
    class Meta:
        model = Author
        fields = ["name", "slug", "job_title", "avatar"]


class TermSerializer(serializers.Serializer):
    name = serializers.CharField()
    slug = serializers.SlugField()


class ArticleImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ArticleImage
        fields = ["id", "image", "caption", "position"]


class ArticleListSerializer(serializers.ModelSerializer):
    author = AuthorSummarySerializer(read_only=True)
    category = TermSerializer(read_only=True)
    tags = TermSerializer(many=True, read_only=True)
    reaction_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = Article
        fields = [
            "id",
            "title",
            "slug",
            "excerpt",
            "cover",
            "cover_alt",
            "author",
            "category",
            "tags",
            "status",
            "published_at",
            "is_featured",
            "is_sponsored",
            "sponsor_name",
            "reading_time",
            "view_count",
            "reaction_count",
        ]


class ArticleDetailSerializer(ArticleListSerializer):
    images = ArticleImageSerializer(many=True, read_only=True)
    my_reaction = serializers.SerializerMethodField()
    is_saved = serializers.SerializerMethodField()

    class Meta(ArticleListSerializer.Meta):
        fields = [
            *ArticleListSerializer.Meta.fields,
            "body",
            "images",
            "meta_title",
            "meta_description",
            "updated_at",
            "my_reaction",
            "is_saved",
        ]

    def _user(self):
        request = self.context.get("request")
        return request.user if request and request.user.is_authenticated else None

    def get_my_reaction(self, article) -> str | None:
        user = self._user()
        return article.reactions.filter(user=user).values_list("kind", flat=True).first() if user else None

    def get_is_saved(self, article) -> bool:
        user = self._user()
        return bool(user) and article.saves.filter(user=user).exists()


class ArticleWriteSerializer(serializers.ModelSerializer):
    """Création et modification. Le statut ne change que par les actions dédiées."""

    category = serializers.SlugRelatedField(slug_field="slug", queryset=Category.objects.all())
    tags = serializers.SlugRelatedField(
        slug_field="slug", queryset=Tag.objects.all(), many=True, required=False
    )
    author = serializers.SlugRelatedField(
        slug_field="slug", queryset=Author.objects.all(), required=False
    )

    EDITOR_ONLY_FIELDS = ["author", "is_featured", "is_sponsored", "sponsor_name"]

    class Meta:
        model = Article
        fields = [
            "title",
            "excerpt",
            "body",
            "cover",
            "cover_alt",
            "author",
            "category",
            "tags",
            "is_featured",
            "is_sponsored",
            "sponsor_name",
            "meta_title",
            "meta_description",
        ]

    def validate(self, attrs):
        user = self.context["request"].user
        if not has_capability(user, Capability.ARTICLES_EDIT_ANY):
            forbidden = [field for field in self.EDITOR_ONLY_FIELDS if field in self.initial_data]
            if forbidden:
                raise serializers.ValidationError(
                    {field: "Champ réservé à la rédaction en chef." for field in forbidden}
                )

        def current(field):
            return attrs.get(field, getattr(self.instance, field, None))

        if current("is_sponsored") and not current("sponsor_name"):
            raise serializers.ValidationError(
                {"sponsor_name": "Un article sponsorisé doit indiquer le nom du sponsor."}
            )
        return attrs

    def create(self, validated_data):
        validated_data.setdefault("author", Author.for_user(self.context["request"].user))
        return super().create(validated_data)


class PublishSerializer(serializers.Serializer):
    published_at = serializers.DateTimeField(
        required=False, help_text="Date future : l'article est programmé. Absente : publication immédiate."
    )


class ReactionSerializer(serializers.ModelSerializer):
    class Meta:
        model = ArticleReaction
        fields = ["kind"]
