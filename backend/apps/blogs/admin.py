from django.contrib import admin

from .models import Article, ArticleImage, Author


class ArticleImageInline(admin.TabularInline):
    model = ArticleImage
    extra = 0


@admin.register(Article)
class ArticleAdmin(admin.ModelAdmin):
    list_display = ["title", "author", "category", "status", "published_at", "is_featured", "view_count"]
    list_filter = ["status", "category", "is_featured", "is_sponsored"]
    list_select_related = ["author", "category"]
    search_fields = ["title", "excerpt", "author__name"]
    autocomplete_fields = ["author", "tags"]
    readonly_fields = ["reading_time", "view_count"]
    date_hierarchy = "published_at"
    inlines = [ArticleImageInline]


@admin.register(Author)
class AuthorAdmin(admin.ModelAdmin):
    list_display = ["name", "job_title", "user"]
    search_fields = ["name"]
    raw_id_fields = ["user"]
