from rest_framework.test import APITestCase

from apps.accounts.roles import Role
from apps.categories.models import Category, Tag
from apps.core.tests.utils import make_article, make_user


class CategoryTests(APITestCase):
    def test_initial_categories_are_public_and_ordered(self):
        names = [item["name"] for item in self.client.get("/api/v1/categories/").json()]
        self.assertEqual(len(names), 9)
        self.assertEqual(names[0], "Actualités Tech")

    def test_inactive_category_is_hidden_from_visitors(self):
        Category.objects.filter(slug="innovation").update(is_active=False)
        self.assertEqual(self.client.get("/api/v1/categories/innovation/").status_code, 404)
        self.client.force_authenticate(make_user(Role.EDITOR_IN_CHIEF))
        self.assertEqual(self.client.get("/api/v1/categories/innovation/").status_code, 200)

    def test_write_requires_capability(self):
        data = {"name": "Robotique"}
        self.assertEqual(self.client.post("/api/v1/categories/", data).status_code, 401)
        self.client.force_authenticate(make_user(Role.JOURNALIST))
        self.assertEqual(self.client.post("/api/v1/categories/", data).status_code, 403)
        self.client.force_authenticate(make_user(Role.EDITOR_IN_CHIEF))
        response = self.client.post("/api/v1/categories/", data)
        self.assertEqual((response.status_code, response.json()["slug"]), (201, "robotique"))

    def test_used_category_cannot_be_deleted(self):
        make_article()
        self.client.force_authenticate(make_user(Role.ADMIN))
        response = self.client.delete("/api/v1/categories/startups/")
        self.assertEqual((response.status_code, response.json()["error"]["code"]), (409, "category_in_use"))

    def test_slugs_stay_unique(self):
        self.assertEqual(Tag.objects.create(name="C++").slug, "c")
        self.assertEqual(Tag.objects.create(name="C#").slug, "c-2")
