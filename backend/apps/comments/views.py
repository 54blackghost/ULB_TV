import re
from datetime import timedelta

from django.db.models import Count, Exists, OuterRef, Prefetch, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import OpenApiParameter, extend_schema, extend_schema_view
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import SAFE_METHODS, BasePermission, IsAuthenticated
from rest_framework.response import Response

from apps.accounts.roles import Capability
from apps.blogs.models import Article
from apps.core.permissions import capability_required, has_capability
from apps.core.viewsets import ActionThrottleMixin
from apps.notifications.services import notify

from .models import REPORTS_BEFORE_HIDING, Comment, CommentLike, CommentReport

MAX_LINKS = 2
EDIT_WINDOW = timedelta(minutes=15)
LINK = re.compile(r"https?://|www\.", re.IGNORECASE)


class PublishedArticleField(serializers.SlugRelatedField):
    # Requête recalculée à chaque appel : la date de référence change avec le temps.
    def get_queryset(self):
        return Article.objects.published()


class AuthorField(serializers.Serializer):
    name = serializers.CharField()
    avatar = serializers.ImageField(allow_null=True)


class CommentSerializer(serializers.ModelSerializer):
    author = serializers.SerializerMethodField()
    like_count = serializers.IntegerField(read_only=True, default=0)
    liked = serializers.BooleanField(read_only=True, default=False)
    is_mine = serializers.SerializerMethodField()
    article = PublishedArticleField(slug_field="slug", write_only=True)
    parent = serializers.PrimaryKeyRelatedField(
        queryset=Comment.objects.all(), required=False, allow_null=True, write_only=True
    )

    class Meta:
        model = Comment
        fields = ["id", "article", "parent", "body", "status", "author", "like_count", "liked", "is_mine", "created_at"]
        read_only_fields = ["status"]

    def get_author(self, comment) -> AuthorField:
        user = comment.user
        request = self.context["request"]
        return {
            "name": user.get_full_name() or "Membre ULB TV",
            "avatar": request.build_absolute_uri(user.avatar.url) if user.avatar else None,
        }

    def get_is_mine(self, comment) -> bool:
        return comment.user_id == self.context["request"].user.pk

    def to_representation(self, comment):
        data = super().to_representation(comment)
        # Un fil garde la place d'un message retiré pour que les réponses restent lisibles.
        own_pending = comment.status == Comment.Status.PENDING and data["is_mine"]
        if comment.status != Comment.Status.VISIBLE and not (own_pending or self.context.get("moderation")):
            data["body"] = "Ce commentaire a été retiré."
            data["author"] = None
        return data

    def validate_body(self, body):
        body = body.strip()
        if not body:
            raise ValidationError("Le commentaire est vide.")
        return body

    def validate(self, attrs):
        if self.instance:  # modification : seul le texte change
            return {"body": attrs["body"]} if "body" in attrs else {}
        parent = attrs.get("parent")
        if parent:
            if parent.article_id != attrs["article"].pk:
                raise ValidationError({"parent": "Ce commentaire appartient à un autre article."})
            # Un seul niveau de réponse : on se rattache au message d'origine.
            attrs["parent"] = parent.parent or parent
        return attrs


class ReportSerializer(serializers.ModelSerializer):
    class Meta:
        model = CommentReport
        fields = ["reason", "details"]


class IsOwnerOrModerator(BasePermission):
    def has_object_permission(self, request, view, comment):
        if request.method in SAFE_METHODS:
            return True
        return comment.user_id == request.user.pk or has_capability(request.user, Capability.COMMENTS_MODERATE)


@extend_schema_view(
    list=extend_schema(
        parameters=[
            OpenApiParameter("article", OpenApiTypes.STR, description="Slug de l'article (obligatoire)"),
        ]
    )
)
class CommentViewSet(
    ActionThrottleMixin,
    mixins.ListModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    mixins.DestroyModelMixin,
    viewsets.GenericViewSet,
):
    """Fil de discussion d'un article : messages et un niveau de réponses."""

    serializer_class = CommentSerializer
    throttle_scopes = {"create": "comment", "report": "comment"}
    http_method_names = ["get", "post", "patch", "put", "delete", "head", "options"]
    filter_backends = []

    def get_permissions(self):
        if self.action in {"list", "moderation"}:
            return [] if self.action == "list" else [capability_required(Capability.COMMENTS_MODERATE)()]
        if self.action in {"approve", "hide"}:
            return [capability_required(Capability.COMMENTS_MODERATE)()]
        return [IsAuthenticated(), IsOwnerOrModerator()]

    def annotated(self, queryset):
        user = self.request.user
        queryset = queryset.select_related("user").annotate(like_count=Count("likes", distinct=True))
        if user.is_authenticated:
            queryset = queryset.annotate(liked=Exists(CommentLike.objects.filter(comment=OuterRef("pk"), user=user)))
        return queryset

    def get_queryset(self):
        if getattr(self, "swagger_fake_view", False):
            return Comment.objects.none()
        return self.annotated(Comment.objects.all())

    def list(self, request):
        article = get_object_or_404(Article.objects.published(), slug=request.query_params.get("article", ""))
        user = request.user
        shown = Q(status=Comment.Status.VISIBLE)
        if user.is_authenticated:
            shown |= Q(user=user, status=Comment.Status.PENDING)  # l'auteur voit son message en attente
        replies = self.annotated(Comment.objects.filter(shown))
        threads = (
            self.annotated(Comment.objects.filter(article=article, parent=None))
            .filter(shown | Q(replies__status=Comment.Status.VISIBLE))
            .distinct()
            .prefetch_related(Prefetch("replies", queryset=replies, to_attr="visible_replies"))
            .order_by("-created_at", "-id")
        )
        page = self.paginate_queryset(threads)
        data = []
        for thread in page:
            item = self.get_serializer(thread).data
            item["replies"] = self.get_serializer(thread.visible_replies, many=True).data
            data.append(item)
        return self.get_paginated_response(data)

    def perform_create(self, serializer):
        user = self.request.user
        body = serializer.validated_data["body"]
        recent = Comment.objects.filter(user=user, created_at__gte=timezone.now() - timedelta(minutes=10))
        if recent.filter(body=body).exists():
            raise ValidationError({"body": "Vous avez déjà publié ce message."})
        # Les liens multiples sont la signature habituelle du spam : un modérateur valide d'abord.
        too_many_links = len(LINK.findall(body)) > MAX_LINKS
        comment = serializer.save(
            user=user, status=Comment.Status.PENDING if too_many_links else Comment.Status.VISIBLE
        )
        parent = comment.parent
        if parent and parent.user_id != user.pk and comment.status == Comment.Status.VISIBLE:
            notify(
                parent.user,
                "comment",
                f"{user.get_full_name() or 'Un membre'} a répondu à votre commentaire.",
                f"/blog/{comment.article.slug}#commentaire-{parent.pk}",
            )

    def perform_update(self, serializer):
        comment = serializer.instance
        is_moderator = has_capability(self.request.user, Capability.COMMENTS_MODERATE)
        if comment.status == Comment.Status.DELETED or (
            not is_moderator and timezone.now() - comment.created_at > EDIT_WINDOW
        ):
            raise ValidationError({"body": "Ce commentaire ne peut plus être modifié."})
        serializer.save()

    def perform_destroy(self, comment):
        # Suppression douce : les réponses restent attachées au fil.
        comment.status = Comment.Status.DELETED
        comment.save(update_fields=["status", "updated_at"])

    def respond(self, comment):
        return Response(self.get_serializer(self.get_queryset().get(pk=comment.pk)).data)

    @extend_schema(methods=["PUT", "DELETE"], request=None)
    @action(detail=True, methods=["put", "delete"])
    def like(self, request, pk=None):
        comment = self.get_object()
        if request.method == "DELETE":
            comment.likes.filter(user=request.user).delete()
        else:
            CommentLike.objects.get_or_create(comment=comment, user=request.user)
        return self.respond(comment)

    def check_object_permissions(self, request, obj):
        if self.action in {"like", "report"}:  # tout membre connecté peut aimer ou signaler
            return
        super().check_object_permissions(request, obj)

    @extend_schema(request=ReportSerializer, responses={204: None})
    @action(detail=True, methods=["post"])
    def report(self, request, pk=None):
        """Signale un commentaire. Il est masqué après plusieurs signalements."""
        comment = self.get_object()
        serializer = ReportSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        CommentReport.objects.update_or_create(comment=comment, user=request.user, defaults=serializer.validated_data)
        open_reports = comment.reports.filter(resolved=False).count()
        if comment.status == Comment.Status.VISIBLE and open_reports >= REPORTS_BEFORE_HIDING:
            comment.status = Comment.Status.PENDING
            comment.save(update_fields=["status", "updated_at"])
        return Response(status=status.HTTP_204_NO_CONTENT)

    @extend_schema(
        parameters=[OpenApiParameter("status", OpenApiTypes.STR, enum=[c.value for c in Comment.Status])]
    )
    @action(detail=False)
    def moderation(self, request):
        """File de modération : commentaires à vérifier et signalements ouverts d'abord."""
        queryset = self.get_queryset().select_related("article").annotate(
            open_reports=Count("reports", filter=Q(reports__resolved=False), distinct=True)
        )
        wanted = request.query_params.get("status")
        queryset = queryset.filter(status=wanted) if wanted else queryset.filter(
            Q(status=Comment.Status.PENDING) | Q(open_reports__gt=0)
        )
        page = self.paginate_queryset(queryset.order_by("-open_reports", "-created_at"))
        context = {**self.get_serializer_context(), "moderation": True}
        data = []
        for comment in page:
            item = CommentSerializer(comment, context=context).data
            item.update(open_reports=comment.open_reports, article=comment.article.slug)
            data.append(item)
        return self.get_paginated_response(data)

    def moderate(self, new_status):
        comment = self.get_object()
        comment.status = new_status
        comment.save(update_fields=["status", "updated_at"])
        comment.reports.update(resolved=True)
        return self.respond(comment)

    @extend_schema(request=None)
    @action(detail=True, methods=["post"])
    def approve(self, request, pk=None):
        """Rend le commentaire visible et clôt ses signalements."""
        return self.moderate(Comment.Status.VISIBLE)

    @extend_schema(request=None)
    @action(detail=True, methods=["post"])
    def hide(self, request, pk=None):
        """Masque le commentaire et clôt ses signalements."""
        return self.moderate(Comment.Status.HIDDEN)
