from datetime import timedelta

from django.db import IntegrityError, transaction
from django.db.models import Count, Q
from django.db.models.functions import TruncDate
from django.utils import timezone
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import APIException
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.accounts.roles import Capability
from apps.core.permissions import capability_required

from . import services
from .models import Campaign, Subscriber

Detail = inline_serializer("NewsletterDetail", {"detail": serializers.CharField()})


class SubscribeSerializer(serializers.Serializer):
    email = serializers.EmailField()
    source = serializers.CharField(max_length=40, required=False, allow_blank=True)


class TokenSerializer(serializers.Serializer):
    token = serializers.CharField()


class SubscribeView(APIView):
    """Inscription. Répond toujours de la même façon, pour ne pas révéler qui est abonné."""

    permission_classes = [AllowAny]
    throttle_scope = "newsletter"

    @extend_schema(request=SubscribeSerializer, responses={202: Detail})
    def post(self, request):
        serializer = SubscribeSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        email = serializer.validated_data["email"].lower()
        subscriber = Subscriber.objects.filter(email__iexact=email).first()
        if subscriber is None:
            try:
                with transaction.atomic():
                    subscriber = Subscriber.objects.create(
                        email=email, source=serializer.validated_data.get("source", "")
                    )
            except IntegrityError:  # inscription simultanée
                subscriber = Subscriber.objects.get(email__iexact=email)
        if subscriber.status != Subscriber.Status.CONFIRMED:
            services.send_confirmation(subscriber)
        return Response(
            {"detail": "Vérifiez votre boîte mail pour confirmer votre inscription."}, status=status.HTTP_202_ACCEPTED
        )


class InvalidToken(APIException):
    status_code = 400
    default_code = "invalid_token"
    default_detail = "Ce lien est invalide ou a expiré."


class ConfirmView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "newsletter"

    @extend_schema(request=TokenSerializer, responses={200: Detail})
    def post(self, request):
        serializer = TokenSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        subscriber = services.read_token(serializer.validated_data["token"], "confirm")
        if subscriber is None:
            raise InvalidToken
        if subscriber.status != Subscriber.Status.CONFIRMED:
            subscriber.status = Subscriber.Status.CONFIRMED
            subscriber.confirmed_at = timezone.now()
            subscriber.unsubscribed_at = None
            subscriber.save()
        return Response({"detail": "Votre inscription est confirmée. Bienvenue !"})


class UnsubscribeView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "newsletter"

    @extend_schema(request=TokenSerializer, responses={200: Detail})
    def post(self, request):
        serializer = TokenSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        subscriber = services.read_token(serializer.validated_data["token"], "unsubscribe")
        if subscriber is None:
            raise InvalidToken
        if subscriber.status != Subscriber.Status.UNSUBSCRIBED:
            subscriber.status = Subscriber.Status.UNSUBSCRIBED
            subscriber.unsubscribed_at = timezone.now()
            subscriber.save()
        return Response({"detail": "Vous êtes désabonné de la newsletter."})


class SubscriberSerializer(serializers.ModelSerializer):
    class Meta:
        model = Subscriber
        fields = ["id", "email", "status", "source", "confirmed_at", "unsubscribed_at", "created_at"]


class SubscriberViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    queryset = Subscriber.objects.all()
    serializer_class = SubscriberSerializer
    permission_classes = [capability_required(Capability.NEWSLETTER_MANAGE)]
    filterset_fields = ["status", "source"]
    search_fields = ["email"]

    @extend_schema(
        responses=inline_serializer(
            "NewsletterStats",
            {
                "confirmed": serializers.IntegerField(),
                "pending": serializers.IntegerField(),
                "unsubscribed": serializers.IntegerField(),
                "last_30_days": serializers.ListField(child=serializers.DictField()),
            },
        )
    )
    @action(detail=False, pagination_class=None, filter_backends=[])
    def stats(self, request):
        """Effectifs et confirmations des 30 derniers jours."""
        totals = Subscriber.objects.aggregate(
            **{s.value: Count("pk", filter=Q(status=s.value)) for s in Subscriber.Status}
        )
        since = timezone.now() - timedelta(days=30)
        daily = (
            Subscriber.objects.filter(confirmed_at__gte=since)
            .annotate(day=TruncDate("confirmed_at"))
            .values("day")
            .annotate(count=Count("pk"))
            .order_by("day")
        )
        return Response({**totals, "last_30_days": list(daily)})


class CampaignSerializer(serializers.ModelSerializer):
    sent_count = serializers.IntegerField(read_only=True, default=0)
    failed_count = serializers.IntegerField(read_only=True, default=0)
    recipient_count = serializers.IntegerField(read_only=True, default=0)

    class Meta:
        model = Campaign
        fields = ["id", "subject", "body", "status", "sent_at", "recipient_count", "sent_count", "failed_count", "created_at"]
        read_only_fields = ["status", "sent_at"]


class CampaignViewSet(viewsets.ModelViewSet):
    """Campagnes éditoriales. Seul un brouillon peut être modifié ou supprimé."""

    serializer_class = CampaignSerializer
    permission_classes = [capability_required(Capability.NEWSLETTER_MANAGE)]

    def get_queryset(self):
        return Campaign.objects.annotate(
            recipient_count=Count("deliveries"),
            sent_count=Count("deliveries", filter=~Q(deliveries__sent_at=None)),
            failed_count=Count("deliveries", filter=~Q(deliveries__error="")),
        )

    def check_object_permissions(self, request, campaign):
        super().check_object_permissions(request, campaign)
        if self.action in {"update", "partial_update", "destroy", "send"} and campaign.status != Campaign.Status.DRAFT:
            raise serializers.ValidationError({"status": "Cette campagne est déjà envoyée."})

    @extend_schema(request=None)
    @action(detail=True, methods=["post"])
    def send(self, request, pk=None):
        """Lance l'envoi aux abonnés confirmés (traité par la commande send_newsletter)."""
        campaign = self.get_object()
        services.queue_campaign(campaign)
        return Response(self.get_serializer(self.get_queryset().get(pk=campaign.pk)).data)
