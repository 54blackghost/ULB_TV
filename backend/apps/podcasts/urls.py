from rest_framework.routers import SimpleRouter

from .views import PodcastEpisodeViewSet, PodcastGuestViewSet, PodcastShowViewSet

router = SimpleRouter()
router.register("podcasts/shows", PodcastShowViewSet, basename="podcast-show")
router.register("podcasts/episodes", PodcastEpisodeViewSet, basename="podcast-episode")
router.register("podcasts/guests", PodcastGuestViewSet, basename="podcast-guest")

urlpatterns = router.urls
