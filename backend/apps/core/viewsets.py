"""Vues de base partagées par les modules de contenu."""

from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response

from apps.analytics.services import record_view
from apps.notifications.services import notify

from .permissions import capability_required, has_capability, read_only_or_capability


class ActionThrottleMixin:
    """Applique une limite de débit propre à certaines actions."""

    throttle_scopes = {}

    def get_throttles(self):
        self.throttle_scope = self.throttle_scopes.get(self.action)
        return super().get_throttles()


class ManagedViewSet(ActionThrottleMixin, viewsets.ModelViewSet):
    """Socle : `manage_capability` désigne les rôles qui gèrent ce contenu."""

    manage_capability = None
    lookup_field = "slug"
    list_serializer_class = None

    @property
    def is_manager(self):
        return has_capability(self.request.user, self.manage_capability)

    @property
    def wants_management_scope(self):
        return self.request.query_params.get("scope") == "manage"

    def get_serializer_class(self):
        if self.action == "list" and self.list_serializer_class:
            return self.list_serializer_class
        return self.serializer_class


class PublishedContentViewSet(ManagedViewSet):
    """Lecture publique des contenus en ligne ; gestion réservée à l'équipe.

    `?scope=manage` donne à l'équipe la liste complète, brouillons compris.
    """

    ordering_fields = ["published_at", "view_count", "created_at"]
    ordering = ["-published_at", "-id"]

    def get_permissions(self):
        if self.action == "view":
            return [AllowAny()]
        return [read_only_or_capability(self.manage_capability)()]

    def get_queryset(self):
        queryset = super().get_queryset()
        if self.is_manager and (self.action != "list" or self.wants_management_scope):
            return queryset
        return queryset.published()

    @extend_schema(request=None, responses={204: None})
    @action(detail=True, methods=["post"])
    def view(self, request, slug=None):
        """Compte une lecture, au plus une par visiteur et par heure."""
        instance = self.get_object()
        if instance in type(instance).objects.published():
            record_view(request, instance)
        return Response(status=status.HTTP_204_NO_CONTENT)


class SubmissionViewSet(ManagedViewSet):
    """Fiches proposées par les membres et validées par l'équipe.

    Le membre modifie sa fiche tant qu'elle n'est pas validée ; chaque
    modification la remet en attente de validation.
    """

    throttle_scopes = {"create": "submission"}
    ordering_fields = ["name", "created_at"]
    public_path = ""  # page publique, par exemple "/startups"

    def get_permissions(self):
        if self.action in {"approve", "reject"}:
            return [capability_required(self.manage_capability)()]
        if self.action in {"list", "retrieve"}:
            return [AllowAny()]
        return [IsAuthenticated()]

    def get_queryset(self):
        queryset = super().get_queryset()
        user = self.request.user
        # « Mes propositions » : ses propres fiches, quel que soit son rôle.
        if self.action == "list" and self.request.query_params.get("mine") and user.is_authenticated:
            return queryset.filter(submitted_by=user)
        if self.action == "list" and not self.wants_management_scope:
            return queryset.approved()
        if self.is_manager:
            return queryset
        if not user.is_authenticated:
            return queryset.none() if self.action == "list" else queryset.approved()
        if self.action == "list":
            return queryset.filter(submitted_by=user)
        return queryset.approved() | queryset.filter(submitted_by=user)

    def check_object_permissions(self, request, obj):
        super().check_object_permissions(request, obj)
        if self.action in {"retrieve", "approve", "reject"} or self.is_manager:
            return
        if obj.submitted_by_id != request.user.pk:
            raise PermissionDenied("Cette fiche ne vous appartient pas.")
        if obj.status == obj.Status.APPROVED:
            raise PermissionDenied("Cette fiche est en ligne : contactez l'équipe pour la modifier.")

    def perform_create(self, serializer):
        statuses = serializer.Meta.model.Status
        initial = statuses.APPROVED if self.is_manager else statuses.PENDING
        serializer.save(submitted_by=self.request.user, status=initial)

    def perform_update(self, serializer):
        if self.is_manager:
            serializer.save()
        else:
            serializer.save(status=serializer.instance.Status.PENDING, review_note="")

    def review(self, new_status, note=""):
        instance = self.get_object()
        instance.status = new_status
        instance.review_note = note
        instance.save(update_fields=["status", "review_note", "updated_at"])
        if instance.submitted_by_id and instance.submitted_by_id != self.request.user.pk:
            if new_status == instance.Status.APPROVED:
                message = f"« {instance.name} » est validé et visible sur ULB TV."
                url = f"{self.public_path}/{instance.slug}"
            else:
                message = f"« {instance.name} » n'a pas été retenu. {note}".strip()
                url = "/profil"
            notify(instance.submitted_by, "submission", message, url)
        return Response(self.get_serializer(instance).data)

    @extend_schema(request=None)
    @action(detail=True, methods=["post"])
    def approve(self, request, slug=None):
        """Valide la fiche et la rend visible."""
        return self.review("approved")

    @extend_schema(request=inline_serializer("Rejection", {"note": serializers.CharField(required=False)}))
    @action(detail=True, methods=["post"])
    def reject(self, request, slug=None):
        """Refuse la fiche, avec un motif transmis à son auteur."""
        note = serializers.CharField(max_length=300, allow_blank=True, required=False).run_validation(
            request.data.get("note", "")
        )
        return self.review("rejected", note)


class SubmissionSerializer(serializers.ModelSerializer):
    """Base des fiches : réserve certains champs à l'équipe et masque le motif de refus."""

    manager_only_fields = ["is_featured"]

    def _view(self):
        return self.context.get("view")

    def validate(self, attrs):
        view = self._view()
        if not (view and view.is_manager):
            forbidden = [name for name in self.manager_only_fields if name in self.initial_data]
            if forbidden:
                raise serializers.ValidationError(
                    {name: "Champ réservé à l'équipe ULB TV." for name in forbidden}
                )
        return attrs

    def to_representation(self, instance):
        data = super().to_representation(instance)
        view = self._view()
        user_pk = view.request.user.pk if view else None
        if not (view and (view.is_manager or instance.submitted_by_id == user_pk)):
            data.pop("review_note", None)
        return data


class InboxSerializer(serializers.ModelSerializer):
    # Champ piège : invisible pour un humain, rempli par les robots.
    website = serializers.CharField(write_only=True, required=False, allow_blank=True)

    def create(self, validated_data):
        validated_data.pop("website", None)
        return super().create(validated_data)


class InboxViewSet(
    ActionThrottleMixin,
    mixins.CreateModelMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    """Formulaire public. Lecture et suivi réservés à l'équipe."""

    manage_capability = None
    manage_serializer_class = None
    throttle_scopes = {"create": "inbox"}
    http_method_names = ["get", "post", "patch", "head", "options"]
    search_fields = ["name", "email", "company", "message"]
    ordering_fields = ["created_at"]

    def get_permissions(self):
        if self.action == "create":
            return [AllowAny()]
        return [capability_required(self.manage_capability)()]

    def get_serializer_class(self):
        return self.serializer_class if self.action == "create" else self.manage_serializer_class

    @extend_schema(
        responses={201: inline_serializer("InboxReceipt", {"detail": serializers.CharField()})}
    )
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        if not serializer.validated_data.get("website"):
            serializer.save()
        # Même réponse pour un robot : il ignore que son message est écarté.
        return Response({"detail": "Votre demande a bien été reçue."}, status=status.HTTP_201_CREATED)
