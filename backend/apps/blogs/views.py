from django.db.models import ProtectedError, Q
from django.shortcuts import get_object_or_404
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import APIException
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from apps.accounts.roles import Capability
from apps.core.related import related_ids
from apps.analytics.services import record_view
from apps.core.permissions import (
    capability_required,
    has_capability,
    read_only_or_capability,
)
from apps.notifications.services import notify

from .filters import ArticleFilter
from .models import Article, ArticleReaction, Author, SavedArticle
from .permissions import ArticlePermission
from .serializers import (
    ArticleDetailSerializer,
    ArticleImageSerializer,
    ArticleListSerializer,
    ArticleWriteSerializer,
    AuthorSerializer,
    PublishSerializer,
    ReactionSerializer,
)

RELATED_LIMIT = 4


class Conflict(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_code = "conflict"


@extend_schema_view(
    list=extend_schema(
        parameters=[
            OpenApiParameter(
                "scope",
                OpenApiTypes.STR,
                enum=["manage"],
                description="`manage` : inclut aussi les contenus non publiés auxquels vous avez accès.",
            )
        ]
    )
)
class ArticleViewSet(viewsets.ModelViewSet):
    queryset = Article.objects.all()
    lookup_field = "slug"
    permission_classes = [ArticlePermission]
    filterset_class = ArticleFilter
    search_fields = ["title", "excerpt", "body", "author__name", "tags__name"]
    ordering_fields = ["published_at", "view_count", "reaction_count", "created_at"]
    ordering = ["-published_at", "-created_at"]

    # --- Visibilité ---------------------------------------------------------

    def get_queryset(self):
        queryset = Article.objects.for_listing().with_reactions()
        # Les listes publiques ne contiennent jamais de brouillon, même pour un rédacteur.
        if self.action == "list" and self.request.query_params.get("scope") != "manage":
            return queryset.published()

        user = self.request.user
        if has_capability(user, Capability.ARTICLES_EDIT_ANY):
            return queryset
        if has_capability(user, Capability.ARTICLES_WRITE):
            public_ids = Article.objects.published().values("pk")
            return queryset.filter(Q(pk__in=public_ids) | Q(author__user=user))
        return queryset.published()

    def get_public_article(self):
        """Article en ligne, pour les interactions ouvertes à tous les lecteurs."""
        return get_object_or_404(Article.objects.published(), slug=self.kwargs["slug"])

    def get_serializer_class(self):
        if self.action == "list":
            return ArticleListSerializer
        if self.action in {"create", "update", "partial_update"}:
            return ArticleWriteSerializer
        return ArticleDetailSerializer

    def detail_response(self, article, status_code=status.HTTP_200_OK):
        fresh = Article.objects.for_listing().with_reactions().get(pk=article.pk)
        serializer = ArticleDetailSerializer(fresh, context=self.get_serializer_context())
        return Response(serializer.data, status=status_code)

    # --- Écriture -----------------------------------------------------------

    @extend_schema(responses={201: ArticleDetailSerializer})
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        return self.detail_response(serializer.save(), status.HTTP_201_CREATED)

    @extend_schema(responses=ArticleDetailSerializer)
    def update(self, request, *args, **kwargs):
        serializer = self.get_serializer(
            self.get_object(), data=request.data, partial=kwargs.get("partial", False)
        )
        serializer.is_valid(raise_exception=True)
        return self.detail_response(serializer.save())

    # --- Workflow éditorial --------------------------------------------------

    def transition(self, article, allowed_from, new_status):
        if article.status not in allowed_from:
            raise Conflict(f"Action impossible : l'article est au statut « {article.get_status_display()} ».")
        article.status = new_status
        article.save(update_fields=["status", "updated_at"])
        return self.detail_response(article)

    @extend_schema(request=None, responses=ArticleDetailSerializer)
    @action(detail=True, methods=["post"])
    def submit(self, request, slug=None):
        """Envoie un brouillon en relecture."""
        return self.transition(self.get_object(), {Article.Status.DRAFT}, Article.Status.IN_REVIEW)

    @extend_schema(request=PublishSerializer, responses=ArticleDetailSerializer)
    @action(
        detail=True,
        methods=["post"],
        permission_classes=[capability_required(Capability.ARTICLES_PUBLISH)],
    )
    def publish(self, request, slug=None):
        """Publie immédiatement, ou programme si une date future est fournie."""
        serializer = PublishSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        article = self.get_object()
        article.publish(at=serializer.validated_data.get("published_at"))
        writer = article.author.user
        if writer and writer != request.user:
            verb = "est programmé" if article.status == Article.Status.SCHEDULED else "est en ligne"
            notify(writer, "article", f"Votre article « {article.title} » {verb}.", f"/blog/{article.slug}")
        return self.detail_response(article)

    @extend_schema(request=None, responses=ArticleDetailSerializer)
    @action(
        detail=True,
        methods=["post"],
        url_path="return-to-draft",
        permission_classes=[capability_required(Capability.ARTICLES_PUBLISH)],
    )
    def return_to_draft(self, request, slug=None):
        """Renvoie l'article à son auteur (refus de relecture ou dépublication)."""
        allowed = set(Article.Status) - {Article.Status.DRAFT}
        return self.transition(self.get_object(), allowed, Article.Status.DRAFT)

    @extend_schema(request=None, responses=ArticleDetailSerializer)
    @action(
        detail=True,
        methods=["post"],
        permission_classes=[capability_required(Capability.ARTICLES_PUBLISH)],
    )
    def archive(self, request, slug=None):
        """Retire l'article du site sans le supprimer."""
        allowed = {Article.Status.PUBLISHED, Article.Status.SCHEDULED}
        return self.transition(self.get_object(), allowed, Article.Status.ARCHIVED)

    # --- Galerie --------------------------------------------------------------

    @extend_schema(request=ArticleImageSerializer, responses={201: ArticleImageSerializer})
    @action(detail=True, methods=["post"])
    def images(self, request, slug=None):
        """Ajoute une image à la galerie."""
        article = self.get_object()
        serializer = ArticleImageSerializer(data=request.data, context=self.get_serializer_context())
        serializer.is_valid(raise_exception=True)
        serializer.save(article=article)
        return Response(serializer.data, status=status.HTTP_201_CREATED)

    @extend_schema(
        request=None,
        responses={204: None},
        parameters=[OpenApiParameter("image_id", OpenApiTypes.INT, OpenApiParameter.PATH)],
    )
    @action(detail=True, methods=["delete"], url_path=r"images/(?P<image_id>\d+)")
    def delete_image(self, request, slug=None, image_id=None):
        """Retire une image de la galerie."""
        get_object_or_404(self.get_object().images, pk=image_id).delete()
        return Response(status=status.HTTP_204_NO_CONTENT)

    # --- Lecteurs ---------------------------------------------------------------

    @extend_schema(responses=ArticleListSerializer(many=True))
    @action(detail=True, pagination_class=None, filter_backends=[])
    def related(self, request, slug=None):
        """Articles recommandés : même catégorie ou tags communs, les plus proches d'abord."""
        article = self.get_public_article()
        ids = related_ids(Article.objects.published(), article, RELATED_LIMIT)
        found = Article.objects.for_listing().with_reactions().in_bulk(ids)
        articles = [found[pk] for pk in ids if pk in found]
        serializer = ArticleListSerializer(articles, many=True, context=self.get_serializer_context())
        return Response(serializer.data)

    @extend_schema(request=None, responses={204: None})
    @action(detail=True, methods=["post"], permission_classes=[AllowAny])
    def view(self, request, slug=None):
        """Compte une lecture, au plus une par visiteur et par heure."""
        record_view(request, self.get_public_article())
        return Response(status=status.HTTP_204_NO_CONTENT)

    @extend_schema(methods=["PUT"], request=ReactionSerializer, responses=ArticleDetailSerializer)
    @extend_schema(methods=["DELETE"], request=None, responses=ArticleDetailSerializer)
    @action(detail=True, methods=["put", "delete"], permission_classes=[IsAuthenticated])
    def reaction(self, request, slug=None):
        """Ajoute, change ou retire sa réaction."""
        article = self.get_public_article()
        if request.method == "DELETE":
            article.reactions.filter(user=request.user).delete()
        else:
            serializer = ReactionSerializer(data=request.data)
            serializer.is_valid(raise_exception=True)
            ArticleReaction.objects.update_or_create(
                article=article,
                user=request.user,
                defaults={"kind": serializer.validated_data.get("kind", ArticleReaction.Kind.LIKE)},
            )
        return self.detail_response(article)

    @extend_schema(request=None, responses={204: None})
    @action(detail=True, methods=["put", "delete"], permission_classes=[IsAuthenticated])
    def save(self, request, slug=None):
        """Ajoute ou retire l'article de ses lectures sauvegardées."""
        article = self.get_public_article()
        if request.method == "DELETE":
            article.saves.filter(user=request.user).delete()
        else:
            SavedArticle.objects.get_or_create(article=article, user=request.user)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @extend_schema(responses=ArticleListSerializer(many=True))
    @action(detail=False, permission_classes=[IsAuthenticated], filter_backends=[])
    def saved(self, request):
        """Articles sauvegardés par l'utilisateur connecté."""
        saved_ids = SavedArticle.objects.filter(user=request.user).values("article")
        articles = (
            Article.objects.published()
            .filter(pk__in=saved_ids)
            .for_listing()
            .with_reactions()
            .order_by("-published_at", "-pk")
        )
        page = self.paginate_queryset(articles)
        serializer = ArticleListSerializer(page, many=True, context=self.get_serializer_context())
        return self.get_paginated_response(serializer.data)


class AuthorViewSet(viewsets.ModelViewSet):
    queryset = Author.objects.all()
    serializer_class = AuthorSerializer
    permission_classes = [read_only_or_capability(Capability.ARTICLES_EDIT_ANY)]
    lookup_field = "slug"
    search_fields = ["name", "job_title"]

    def perform_destroy(self, instance):
        try:
            instance.delete()
        except ProtectedError as exc:
            raise Conflict("Cet auteur a signé des articles : il ne peut pas être supprimé.") from exc
