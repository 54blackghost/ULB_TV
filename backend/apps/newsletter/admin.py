from django.contrib import admin

from .models import Campaign, Subscriber


@admin.register(Subscriber)
class SubscriberAdmin(admin.ModelAdmin):
    list_display = ["email", "status", "source", "confirmed_at", "created_at"]
    list_filter = ["status"]
    search_fields = ["email"]


@admin.register(Campaign)
class CampaignAdmin(admin.ModelAdmin):
    list_display = ["subject", "status", "sent_at"]
    list_filter = ["status"]
