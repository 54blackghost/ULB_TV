from datetime import timedelta

from django.contrib.auth import get_user_model
from django.db.models import Count, Sum
from django.db.models.functions import TruncDate
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.roles import Capability
from apps.blogs.models import Article, ArticleReaction
from apps.comments.models import Comment
from apps.contact.models import ContactRequest
from apps.core.permissions import capability_required
from apps.creators.models import CreatorProfile
from apps.events.models import Event
from apps.learning.models import Resource
from apps.media.models import Video
from apps.newsletter.models import Subscriber
from apps.partnerships.models import PartnershipRequest
from apps.podcasts.models import PodcastEpisode
from apps.startups.models import Startup

from .models import DailyViews

DAYS = 30


def daily(queryset, field):
    since = timezone.now() - timedelta(days=DAYS)
    rows = (
        queryset.filter(**{f"{field}__gte": since})
        .annotate(day=TruncDate(field))
        .values("day")
        .annotate(count=Count("pk"))
        .order_by("day")
    )
    return [{"date": row["day"], "count": row["count"]} for row in rows]


class OverviewView(APIView):
    """Indicateurs du tableau de bord, calculés sur les données réelles."""

    permission_classes = [capability_required(Capability.ANALYTICS_VIEW)]

    @extend_schema(responses={200: {"type": "object"}})
    def get(self, request):
        since = timezone.localdate() - timedelta(days=DAYS)
        views = DailyViews.objects.filter(date__gte=since)
        totals = {
            "articles": Article.objects.published().count(),
            "videos": Video.objects.published().count(),
            "podcast_episodes": PodcastEpisode.objects.published().count(),
            "learning_resources": Resource.objects.published().count(),
            "users": get_user_model().objects.filter(is_active=True).count(),
            "subscribers": Subscriber.objects.filter(status=Subscriber.Status.CONFIRMED).count(),
            "startups": Startup.objects.approved().count(),
            "events": Event.objects.approved().count(),
            "creators": CreatorProfile.objects.approved().count(),
            "comments": Comment.objects.filter(status=Comment.Status.VISIBLE).count(),
            "reactions": ArticleReaction.objects.count(),
            "views": sum(model.objects.aggregate(total=Sum("view_count"))["total"] or 0 for model in [Article, Video, PodcastEpisode, Resource]),
        }
        to_review = {
            "articles": Article.objects.filter(status=Article.Status.IN_REVIEW).count(),
            "startups": Startup.objects.filter(status=Startup.Status.PENDING).count(),
            "events": Event.objects.filter(status=Event.Status.PENDING).count(),
            "creators": CreatorProfile.objects.filter(status=CreatorProfile.Status.PENDING).count(),
            "comments": Comment.objects.filter(status=Comment.Status.PENDING).count(),
            "partnership_requests": PartnershipRequest.objects.filter(status="new").count(),
            "contact_requests": ContactRequest.objects.filter(status="new").count(),
        }
        return Response(
            {
                "totals": totals,
                "to_review": to_review,
                "views_by_day": list(
                    views.values("date").annotate(views=Sum("views")).order_by("date")
                ),
                "views_by_content": dict(
                    views.values_list("content").annotate(total=Sum("views")).order_by()
                ),
                "signups_by_day": daily(get_user_model().objects.all(), "date_joined"),
                "subscribers_by_day": daily(Subscriber.objects.all(), "confirmed_at"),
                "top_articles": list(
                    Article.objects.published().order_by("-view_count").values("title", "slug", "view_count")[:5]
                ),
            }
        )
