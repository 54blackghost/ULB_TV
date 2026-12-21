from django.contrib import admin

from .models import Livestream


@admin.register(Livestream)
class LivestreamAdmin(admin.ModelAdmin):
    list_display = ["title", "starts_at", "state", "status"]
    list_filter = ["state", "status"]
    search_fields = ["title"]
    autocomplete_fields = ["presenter"]
