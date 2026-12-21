from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path
from drf_spectacular.views import SpectacularAPIView, SpectacularSwaggerView

api_v1 = [
    path("", include("apps.core.urls")),
    path("", include("apps.accounts.urls")),
    path("", include("apps.categories.urls")),
    path("", include("apps.blogs.urls")),
    path("", include("apps.comments.urls")),
    path("", include("apps.media.urls")),
    path("", include("apps.podcasts.urls")),
    path("", include("apps.livestreams.urls")),
    path("", include("apps.startups.urls")),
    path("", include("apps.events.urls")),
    path("", include("apps.learning.urls")),
    path("", include("apps.creators.urls")),
    path("", include("apps.newsletter.urls")),
    path("", include("apps.advertising.urls")),
    path("", include("apps.notifications.urls")),
    path("", include("apps.search.urls")),
    path("", include("apps.analytics.urls")),
    path("", include("apps.contact.urls")),
    path("", include("apps.partnerships.urls")),
    path("schema/", SpectacularAPIView.as_view(), name="schema"),
    path("docs/", SpectacularSwaggerView.as_view(url_name="schema"), name="docs"),
]

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/v1/", include(api_v1)),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
