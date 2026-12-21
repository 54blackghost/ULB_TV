from django.contrib import admin

from .models import Event


@admin.register(Event)
class EventAdmin(admin.ModelAdmin):
    list_display = ["name", "kind", "starts_at", "city", "status", "is_featured"]
    list_filter = ["status", "kind", "is_online", "country"]
    search_fields = ["name", "organizer"]
    raw_id_fields = ["submitted_by"]
    filter_horizontal = ["coverage"]
    date_hierarchy = "starts_at"
