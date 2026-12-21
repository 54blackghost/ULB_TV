from django.contrib.auth import get_user_model
from django.db import IntegrityError, transaction
from rest_framework.test import APITestCase

from apps.accounts.roles import ROLE_CAPABILITIES, Role
from apps.core.tests.utils import PASSWORD, make_user

User = get_user_model()


class RoleTests(APITestCase):
    def test_every_role_has_capabilities_defined(self):
        self.assertEqual(set(ROLE_CAPABILITIES), set(Role))

    def test_django_flags_follow_the_role(self):
        user = User.objects.create_superuser("root@exemple.test", PASSWORD)
        self.assertEqual((user.role, user.is_superuser, user.is_staff), (Role.SUPER_ADMIN, True, True))
        user.role = Role.USER
        user.save(update_fields=["role"])
        user.refresh_from_db()
        self.assertEqual((user.is_superuser, user.is_staff), (False, False))

    def test_inactive_user_has_no_capability(self):
        self.assertEqual(make_user(Role.ADMIN, is_active=False).capabilities, frozenset())

    def test_email_is_unique_whatever_the_case(self):
        make_user(email="awa@exemple.test")
        with self.assertRaises(IntegrityError), transaction.atomic():
            make_user(email="AWA@exemple.test")


class AuthTests(APITestCase):
    def register(self, **extra):
        data = {
            "email": "Awa@Exemple.test",
            "password": PASSWORD,
            "first_name": "Awa",
            "last_name": "Ndiaye",
            **extra,
        }
        return self.client.post("/api/v1/auth/register/", data)

    def login(self, email="user@exemple.test", password=PASSWORD):
        return self.client.post("/api/v1/auth/token/", {"email": email, "password": password})

    def test_register_never_grants_a_role(self):
        response = self.register(role=Role.SUPER_ADMIN, is_superuser=True, is_staff=True)
        self.assertEqual(response.status_code, 201)
        self.assertNotIn("password", response.json())
        user = User.objects.get()
        self.assertEqual((user.email, user.role), ("awa@exemple.test", Role.USER))
        self.assertFalse(user.is_superuser or user.is_staff)

    def test_register_rejects_duplicates_and_weak_passwords(self):
        make_user(email="awa@exemple.test")
        self.assertIn("email", self.register().json()["error"]["fields"])
        weak = self.register(email="autre@exemple.test", password="12345678")
        self.assertIn("password", weak.json()["error"]["fields"])

    def test_login_then_profile(self):
        make_user(Role.JOURNALIST, email="user@exemple.test")
        token = self.login(email="USER@exemple.test").json()["access"]
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        profile = self.client.get("/api/v1/auth/me/").json()
        self.assertEqual(profile["capabilities"], ["articles.write"])

    def test_bad_password_and_inactive_account_are_refused(self):
        user = make_user()
        self.assertEqual(self.login(password="mauvais").status_code, 401)
        user.is_active = False
        user.save()
        self.assertEqual(self.login().status_code, 401)

    def test_profile_cannot_change_role_or_email(self):
        user = make_user()
        self.client.force_authenticate(user)
        self.client.patch(
            "/api/v1/auth/me/", {"role": "admin", "email": "x@y.test", "first_name": "Binta"}
        )
        user.refresh_from_db()
        self.assertEqual((user.role, user.email, user.first_name), (Role.USER, "user@exemple.test", "Binta"))

    def test_logout_revokes_refresh_token(self):
        make_user()
        tokens = self.login().json()
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
        self.assertEqual(
            self.client.post("/api/v1/auth/logout/", {"refresh": tokens["refresh"]}).status_code, 204
        )
        refresh = self.client.post("/api/v1/auth/token/refresh/", {"refresh": tokens["refresh"]})
        self.assertEqual(refresh.status_code, 401)

    def test_password_change_closes_every_session(self):
        make_user()
        tokens = self.login().json()
        self.client.credentials(HTTP_AUTHORIZATION=f"Bearer {tokens['access']}")
        url, new = "/api/v1/auth/password/", "Karite-Solide-2027"
        wrong = self.client.post(url, {"current_password": "faux", "password": new})
        self.assertEqual(wrong.status_code, 400)
        right = self.client.post(url, {"current_password": PASSWORD, "password": new})
        self.assertEqual(right.status_code, 204)

        self.assertEqual(self.client.get("/api/v1/auth/me/").status_code, 401)
        self.client.credentials()
        refresh = self.client.post("/api/v1/auth/token/refresh/", {"refresh": tokens["refresh"]})
        self.assertEqual(refresh.status_code, 401)
        self.assertEqual(self.login(password=new).status_code, 200)


class UserManagementTests(APITestCase):
    def setUp(self):
        self.member = make_user()
        self.admin = make_user(Role.ADMIN)
        self.root = make_user(Role.SUPER_ADMIN)

    def set_role(self, actor, target, role):
        self.client.force_authenticate(actor)
        return self.client.patch(f"/api/v1/users/{target.pk}/", {"role": role}).status_code

    def test_list_is_reserved_to_admins(self):
        self.assertEqual(self.client.get("/api/v1/users/").status_code, 401)
        for actor, expected in [(self.member, 403), (make_user(Role.EDITOR_IN_CHIEF), 403), (self.admin, 200)]:
            self.client.force_authenticate(actor)
            self.assertEqual(self.client.get("/api/v1/users/").status_code, expected)

    def test_admin_cannot_escalate(self):
        self.assertEqual(self.set_role(self.admin, self.member, Role.JOURNALIST), 200)
        self.assertEqual(self.set_role(self.admin, self.member, Role.ADMIN), 400)
        self.assertEqual(self.set_role(self.admin, self.root, Role.USER), 400)
        self.assertEqual(self.set_role(self.admin, self.admin, Role.SUPER_ADMIN), 400)

    def test_super_admin_can_appoint_admins(self):
        self.assertEqual(self.set_role(self.root, self.member, Role.ADMIN), 200)
