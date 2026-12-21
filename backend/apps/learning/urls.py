from rest_framework.routers import SimpleRouter

from .views import LearningPathViewSet, ResourceViewSet

router = SimpleRouter()
router.register("learning/resources", ResourceViewSet, basename="learning-resource")
router.register("learning/paths", LearningPathViewSet, basename="learning-path")

urlpatterns = router.urls
