from django.contrib.auth import get_user_model
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from .roles import PRIVILEGED_ROLES, Role

User = get_user_model()


def check_password_strength(password, user):
    """Applique les règles Django et rattache les erreurs au bon champ."""
    try:
        validate_password(password, user)
    except DjangoValidationError as exc:
        raise serializers.ValidationError({"password": exc.messages}) from exc


class RegisterSerializer(serializers.ModelSerializer):
    # Le rôle n'est volontairement pas accepté : toute inscription crée un simple utilisateur.
    password = serializers.CharField(write_only=True, style={"input_type": "password"})

    class Meta:
        model = User
        fields = ["id", "email", "password", "first_name", "last_name"]
        extra_kwargs = {
            "email": {"validators": []},
            "first_name": {"required": True, "allow_blank": False},
            "last_name": {"required": True, "allow_blank": False},
        }

    def validate_email(self, value):
        if User.objects.filter(email__iexact=value).exists():
            raise serializers.ValidationError("Un compte existe déjà avec cette adresse email.")
        return value.lower()

    def validate(self, attrs):
        profile = {key: value for key, value in attrs.items() if key != "password"}
        check_password_strength(attrs["password"], User(**profile))
        return attrs

    def create(self, validated_data):
        return User.objects.create_user(**validated_data)


class MeSerializer(serializers.ModelSerializer):
    capabilities = serializers.SerializerMethodField()
    role_label = serializers.CharField(source="get_role_display", read_only=True)

    class Meta:
        model = User
        fields = [
            "id", "email", "first_name", "last_name", "avatar", "role", "role_label", "capabilities", "date_joined",
        ]  # fmt: skip
        read_only_fields = ["email", "role", "date_joined"]

    def get_capabilities(self, user) -> list[str]:
        return sorted(user.capabilities)


class PasswordChangeSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    password = serializers.CharField(write_only=True)

    def validate_current_password(self, value):
        if not self.context["request"].user.check_password(value):
            raise serializers.ValidationError("Le mot de passe actuel est incorrect.")
        return value

    def validate(self, attrs):
        check_password_strength(attrs["password"], self.context["request"].user)
        return attrs


class LogoutSerializer(serializers.Serializer):
    refresh = serializers.CharField()


class UserAdminSerializer(serializers.ModelSerializer):
    """Gestion des comptes : seuls le rôle et l'activation sont modifiables."""

    class Meta:
        model = User
        fields = ["id", "email", "first_name", "last_name", "role", "is_active", "date_joined", "last_login"]
        read_only_fields = ["email", "first_name", "last_name", "date_joined", "last_login"]

    def validate(self, attrs):
        actor, target = self.context["request"].user, self.instance
        if target == actor:
            raise serializers.ValidationError("Vous ne pouvez pas modifier votre propre rôle ou statut.")
        touches_privilege = target.role in PRIVILEGED_ROLES or attrs.get("role") in PRIVILEGED_ROLES
        if touches_privilege and actor.role != Role.SUPER_ADMIN:
            raise serializers.ValidationError(
                "Seul un super administrateur peut gérer les comptes administrateurs."
            )
        return attrs


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    password = serializers.CharField(write_only=True)
