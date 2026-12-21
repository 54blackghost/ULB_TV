from django.contrib import admin

from .models import DailyViews


@admin.register(DailyViews)
class DailyViewsAdmin(admin.ModelAdmin):
    list_display = ["date", "content", "views"]
    list_filter = ["content"]
