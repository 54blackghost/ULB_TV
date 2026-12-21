from django.contrib import admin

from .models import LearningPath, PathStep, Resource


@admin.register(Resource)
class ResourceAdmin(admin.ModelAdmin):
    list_display = ["title", "kind", "topic", "level", "status", "published_at"]
    list_filter = ["status", "kind", "topic", "level"]
    search_fields = ["title"]
    autocomplete_fields = ["author"]


class StepInline(admin.TabularInline):
    model = PathStep
    extra = 0
    autocomplete_fields = ["resource"]


@admin.register(LearningPath)
class LearningPathAdmin(admin.ModelAdmin):
    list_display = ["title", "topic", "level", "status"]
    list_filter = ["status", "topic", "level"]
    inlines = [StepInline]
