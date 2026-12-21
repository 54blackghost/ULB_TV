from django.contrib import admin

from .models import Comment, CommentReport


class ReportInline(admin.TabularInline):
    model = CommentReport
    extra = 0
    raw_id_fields = ["user"]


@admin.register(Comment)
class CommentAdmin(admin.ModelAdmin):
    list_display = ["__str__", "user", "article", "status", "created_at"]
    list_filter = ["status"]
    search_fields = ["body", "user__email"]
    raw_id_fields = ["user", "article", "parent"]
    inlines = [ReportInline]
