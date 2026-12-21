from django.contrib import admin

from .models import ContactRequest


@admin.register(ContactRequest)
class ContactRequestAdmin(admin.ModelAdmin):
    list_display = ["subject", "kind", "name", "email", "status", "created_at"]
    list_filter = ["kind", "status"]
    search_fields = ["subject", "name", "email", "message"]
    readonly_fields = ["kind", "name", "email", "phone", "company", "subject", "message"]
