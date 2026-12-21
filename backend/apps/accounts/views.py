from django.conf import settings
from django.contrib.auth import get_user_model
from django.contrib.auth.tokens import default_token_generator
from django.core.mail import EmailMessage
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from django.db import transaction
from drf_spectacular.utils import extend_schema
from rest_framework import generics, mixins, status, viewsets
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.exceptions import ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework_simplejwt.views import TokenObtainPairView

from apps.core.permissions import capability_required

from .roles import Capability
from .serializers import (
    LogoutSerializer,
    MeSerializer,
    PasswordChangeSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    RegisterSerializer,
    UserAdminSerializer,
    check_password_strength,
)

User = get_user_model()


class RegisterView(generics.CreateAPIView):
    serializer_class = RegisterSerializer
    permission_classes = [AllowAny]
    throttle_scope = "register"


class LoginView(TokenObtainPairView):
    throttle_scope = "login"


class LogoutView(APIView):
    """Révoque le jeton de rafraîchissement de l'utilisateur connecté."""

    permission_classes = [IsAuthenticated]

    @extend_schema(request=LogoutSerializer, responses={204: None})
    def post(self, request):
        serializer = LogoutSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            RefreshToken(serializer.validated_data["refresh"]).blacklist()
        except TokenError:
            pass  # Déjà expiré ou révoqué : l'utilisateur est bien déconnecté.
        return Response(status=status.HTTP_204_NO_CONTENT)


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = MeSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        return self.request.user


class PasswordChangeView(APIView):
    """Change le mot de passe et déconnecte toutes les sessions."""

    permission_classes = [IsAuthenticated]
    throttle_scope = "login"

    @extend_schema(request=PasswordChangeSerializer, responses={204: None})
    @transaction.atomic
    def post(self, request):
        serializer = PasswordChangeSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        user = request.user
        user.set_password(serializer.validated_data["password"])
        user.save(update_fields=["password"])
        revoke_sessions(user)
        return Response(status=status.HTTP_204_NO_CONTENT)


def revoke_sessions(user):
    for token in OutstandingToken.objects.filter(user=user, blacklistedtoken=None):
        BlacklistedToken.objects.get_or_create(token=token)


class PasswordResetRequestView(APIView):
    """Envoie un lien de réinitialisation. Répond pareil que le compte existe ou non."""

    permission_classes = [AllowAny]
    throttle_scope = "password_reset"

    @extend_schema(request=PasswordResetRequestSerializer, responses={202: None})
    def post(self, request):
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = User.objects.filter(email__iexact=serializer.validated_data["email"], is_active=True).first()
        if user and user.has_usable_password():
            uid = urlsafe_base64_encode(force_bytes(user.pk))
            token = default_token_generator.make_token(user)
            link = f"{settings.FRONTEND_URL}/mot-de-passe/nouveau?uid={uid}&token={token}"
            EmailMessage(
                "Réinitialisation de votre mot de passe ULB TV",
                f"Bonjour,\n\nPour choisir un nouveau mot de passe, ouvrez ce lien :\n{link}\n\n"
                "Si vous n'avez rien demandé, ignorez ce message : votre mot de passe reste inchangé.\n\n"
                "L'équipe ULB TV",
                to=[user.email],
            ).send()
        return Response(
            {"detail": "Si un compte existe pour cette adresse, un email vient d'être envoyé."},
            status=status.HTTP_202_ACCEPTED,
        )


class PasswordResetConfirmView(APIView):
    permission_classes = [AllowAny]
    throttle_scope = "password_reset"

    @extend_schema(request=PasswordResetConfirmSerializer, responses={204: None})
    @transaction.atomic
    def post(self, request):
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data
        try:
            user = User.objects.get(pk=force_str(urlsafe_base64_decode(data["uid"])), is_active=True)
        except (User.DoesNotExist, ValueError, TypeError, OverflowError):
            user = None
        # Le jeton expire après PASSWORD_RESET_TIMEOUT et ne sert qu'une fois (il dépend du mot de passe).
        if user is None or not default_token_generator.check_token(user, data["token"]):
            raise ValidationError({"token": "Ce lien est invalide ou a expiré."})
        check_password_strength(data["password"], user)
        user.set_password(data["password"])
        user.save(update_fields=["password"])
        revoke_sessions(user)
        return Response(status=status.HTTP_204_NO_CONTENT)


class UserViewSet(
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    viewsets.GenericViewSet,
):
    """Administration des comptes. Un compte se désactive, il ne se supprime pas."""

    queryset = User.objects.all()
    serializer_class = UserAdminSerializer
    permission_classes = [capability_required(Capability.USERS_MANAGE)]
    http_method_names = ["get", "patch", "head", "options"]
    filterset_fields = ["role", "is_active"]
    search_fields = ["email", "first_name", "last_name"]
    ordering_fields = ["date_joined", "email"]
