from rest_framework.routers import SimpleRouter

from .views import LivestreamViewSet

router = SimpleRouter()
router.register("lives", LivestreamViewSet, basename="live")

urlpatterns = router.urls
