from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models
from django.db.models.functions import Lower

from apps.core.validators import validate_image

from .roles import ROLE_CAPABILITIES, Role


class UserManager(BaseUserManager):
    use_in_migrations = True

    def _create(self, email, password, **extra):
        if not email:
            raise ValueError("L'adresse email est obligatoire.")
        user = self.model(email=self.normalize_email(email), **extra)
        user.set_password(password)
        user.save(using=self._db)
        return user

    def create_user(self, email, password=None, **extra):
        extra.setdefault("role", Role.USER)
        return self._create(email, password, **extra)

    def create_superuser(self, email, password=None, **extra):
        extra["role"] = Role.SUPER_ADMIN
        return self._create(email, password, **extra)

    def get_by_natural_key(self, email):
        return self.get(email__iexact=email)


class User(AbstractUser):
    """Compte ULB TV, identifié par son adresse email."""

    username = None
    email = models.EmailField("adresse email", unique=True)
    role = models.CharField("rôle", max_length=20, choices=Role.choices, default=Role.USER, db_index=True)
    avatar = models.ImageField(upload_to="avatars/", blank=True, validators=[validate_image])

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["first_name", "last_name"]

    objects = UserManager()

    class Meta:
        verbose_name = "utilisateur"
        verbose_name_plural = "utilisateurs"
        ordering = ["-date_joined"]
        constraints = [
            models.UniqueConstraint(
                Lower("email"),
                name="accounts_user_email_ci_unique",
                violation_error_message="Un compte existe déjà avec cette adresse email.",
            ),
        ]

    def __str__(self):
        return self.get_full_name() or self.email

    def save(self, *args, **kwargs):
        # Le rôle est la seule source de vérité : les drapeaux Django en découlent.
        is_super_admin = self.role == Role.SUPER_ADMIN
        self.is_superuser = is_super_admin
        self.is_staff = is_super_admin
        update_fields = kwargs.get("update_fields")
        if update_fields is not None and "role" in update_fields:
            kwargs["update_fields"] = {*update_fields, "is_superuser", "is_staff"}
        super().save(*args, **kwargs)

    @property
    def capabilities(self):
        return ROLE_CAPABILITIES.get(self.role, frozenset()) if self.is_active else frozenset()

    def has_capability(self, capability):
        return capability in self.capabilities
