from django.contrib import admin

from .models import CreatorProfile, CreatorProject


class ProjectInline(admin.TabularInline):
    model = CreatorProject
    extra = 0


@admin.register(CreatorProfile)
class CreatorProfileAdmin(admin.ModelAdmin):
    list_display = ["name", "field", "country", "status", "is_featured"]
    list_filter = ["status", "field", "country"]
    search_fields = ["name", "headline"]
    raw_id_fields = ["submitted_by"]
    inlines = [ProjectInline]
