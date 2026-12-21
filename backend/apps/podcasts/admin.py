from django.contrib import admin

from .models import PodcastEpisode, PodcastGuest, PodcastShow


@admin.register(PodcastShow)
class PodcastShowAdmin(admin.ModelAdmin):
    list_display = ["title", "category", "status", "published_at"]
    list_filter = ["status", "category"]
    search_fields = ["title"]
    autocomplete_fields = ["hosts"]


@admin.register(PodcastEpisode)
class PodcastEpisodeAdmin(admin.ModelAdmin):
    list_display = ["title", "show", "season", "number", "status", "published_at", "view_count"]
    list_filter = ["status", "show"]
    search_fields = ["title"]
    autocomplete_fields = ["guests"]


@admin.register(PodcastGuest)
class PodcastGuestAdmin(admin.ModelAdmin):
    list_display = ["name", "job_title"]
    search_fields = ["name"]
