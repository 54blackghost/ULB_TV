from django.contrib import admin

from .models import Partner, PartnershipRequest


@admin.register(Partner)
class PartnerAdmin(admin.ModelAdmin):
    list_display = ["name", "is_public", "position"]
    list_editable = ["is_public", "position"]
    search_fields = ["name"]


@admin.register(PartnershipRequest)
class PartnershipRequestAdmin(admin.ModelAdmin):
    list_display = ["company", "kind", "name", "email", "status", "created_at"]
    list_filter = ["kind", "status"]
    search_fields = ["company", "name", "email"]
