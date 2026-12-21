from rest_framework.routers import SimpleRouter

from .views import StartupViewSet

router = SimpleRouter()
router.register("startups", StartupViewSet, basename="startup")

urlpatterns = router.urls
