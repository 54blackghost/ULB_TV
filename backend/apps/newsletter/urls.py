from django.urls import path
from rest_framework.routers import SimpleRouter

from .views import CampaignViewSet, ConfirmView, SubscribeView, SubscriberViewSet, UnsubscribeView

router = SimpleRouter()
router.register("newsletter/subscribers", SubscriberViewSet, basename="subscriber")
router.register("newsletter/campaigns", CampaignViewSet, basename="campaign")

urlpatterns = [
    path("newsletter/subscribe/", SubscribeView.as_view(), name="newsletter-subscribe"),
    path("newsletter/confirm/", ConfirmView.as_view(), name="newsletter-confirm"),
    path("newsletter/unsubscribe/", UnsubscribeView.as_view(), name="newsletter-unsubscribe"),
    *router.urls,
]
