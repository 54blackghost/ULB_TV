from rest_framework.permissions import SAFE_METHODS, BasePermission

from apps.accounts.roles import Capability
from apps.core.permissions import has_capability

from .models import Article


class ArticlePermission(BasePermission):
    """Lecture publique ; écriture sur ses propres brouillons, ou sur tout pour la rédaction en chef.

    Une fois publié, un article ne peut plus être modifié par son auteur : tout
    changement en ligne repasse par la rédaction en chef.
    """

    def has_permission(self, request, view):
        return request.method in SAFE_METHODS or has_capability(
            request.user, Capability.ARTICLES_WRITE
        )

    def has_object_permission(self, request, view, article):
        if request.method in SAFE_METHODS:
            return True  # la visibilité est déjà filtrée par le queryset
        if has_capability(request.user, Capability.ARTICLES_EDIT_ANY):
            return True
        is_owner = article.author.user_id == request.user.id
        return is_owner and article.status in {Article.Status.DRAFT, Article.Status.IN_REVIEW}
