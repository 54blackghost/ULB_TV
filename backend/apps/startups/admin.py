from django.contrib import admin

from .models import Startup


@admin.register(Startup)
class StartupAdmin(admin.ModelAdmin):
    list_display = ["name", "country", "sector", "status", "is_verified", "is_featured"]
    list_filter = ["status", "sector", "country", "is_verified"]
    search_fields = ["name", "founders"]
    raw_id_fields = ["submitted_by"]
    filter_horizontal = ["articles"]
