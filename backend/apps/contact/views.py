from rest_framework import serializers
from rest_framework.routers import SimpleRouter

from apps.accounts.roles import Capability
from apps.core.viewsets import InboxSerializer, InboxViewSet

from .models import ContactRequest

PUBLIC_FIELDS = ["kind", "name", "email", "phone", "company", "subject", "message", "website"]


class ContactSerializer(InboxSerializer):
    class Meta:
        model = ContactRequest
        fields = PUBLIC_FIELDS


class ContactManageSerializer(serializers.ModelSerializer):
    class Meta:
        model = ContactRequest
        fields = ["id", *PUBLIC_FIELDS[:-1], "status", "internal_note", "created_at"]
        read_only_fields = PUBLIC_FIELDS[:-1]


class ContactViewSet(InboxViewSet):
    queryset = ContactRequest.objects.all()
    serializer_class = ContactSerializer
    manage_serializer_class = ContactManageSerializer
    manage_capability = Capability.REQUESTS_MANAGE
    filterset_fields = ["kind", "status"]


router = SimpleRouter()
router.register("contact", ContactViewSet, basename="contact")
