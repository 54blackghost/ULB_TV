from rest_framework.routers import SimpleRouter

from .views import ArticleViewSet, AuthorViewSet

router = SimpleRouter()
router.register("articles", ArticleViewSet, basename="article")
router.register("authors", AuthorViewSet, basename="author")

urlpatterns = router.urls
