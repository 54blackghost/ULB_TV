from django.db.models import ProtectedError
from rest_framework import status, viewsets
from rest_framework.exceptions import APIException

from apps.accounts.roles import Capability
from apps.core.permissions import has_capability, read_only_or_capability

from .models import Category, Tag
from .serializers import CategorySerializer, TagSerializer


class CategoryInUse(APIException):
    status_code = status.HTTP_409_CONFLICT
    default_detail = "Cette catégorie contient des contenus. Désactivez-la ou déplacez-les d'abord."
    default_code = "category_in_use"


class CategoryViewSet(viewsets.ModelViewSet):
    queryset = Category.objects.all()
    serializer_class = CategorySerializer
    permission_classes = [read_only_or_capability(Capability.CATEGORIES_MANAGE)]
    lookup_field = "slug"
    pagination_class = None  # liste courte, affichée en entier dans les menus
    search_fields = ["name"]

    def get_queryset(self):
        queryset = super().get_queryset()
        if has_capability(self.request.user, Capability.CATEGORIES_MANAGE):
            return queryset
        return queryset.filter(is_active=True)

    def perform_destroy(self, instance):
        try:
            instance.delete()
        except ProtectedError as exc:
            raise CategoryInUse from exc


class TagViewSet(viewsets.ModelViewSet):
    queryset = Tag.objects.all()
    serializer_class = TagSerializer
    permission_classes = [read_only_or_capability(Capability.CATEGORIES_MANAGE)]
    lookup_field = "slug"
    search_fields = ["name"]
