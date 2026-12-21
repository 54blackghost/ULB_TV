from django.contrib import admin

from .models import AdCampaign


@admin.register(AdCampaign)
class AdCampaignAdmin(admin.ModelAdmin):
    list_display = ["name", "advertiser", "placement", "starts_on", "ends_on", "status", "impressions", "clicks"]
    list_filter = ["status", "placement", "format"]
    search_fields = ["name", "advertiser__name"]
    readonly_fields = ["impressions", "clicks"]
