from django.contrib import admin

from .models import Video


@admin.register(Video)
class VideoAdmin(admin.ModelAdmin):
    list_display = ["title", "format", "category", "status", "published_at", "view_count"]
    list_filter = ["status", "format", "category"]
    search_fields = ["title"]
    autocomplete_fields = ["presenter", "tags"]
