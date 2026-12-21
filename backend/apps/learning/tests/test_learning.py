from rest_framework.test import APITestCase

from apps.accounts.roles import Role
from apps.core.tests.utils import make_user, pdf_file
from apps.learning.models import LearningPath, Resource


def make_resource(title, **extra):
    fields = {"kind": "tutorial", "topic": "web", "level": "beginner", "status": "published", **extra}
    return Resource.objects.create(title=title, **fields)


class LearningTests(APITestCase):
    def test_kind_specific_requirements(self):
        self.client.force_authenticate(make_user(Role.EDITOR_IN_CHIEF))
        url = "/api/v1/learning/resources/"
        base = {"title": "Guide", "topic": "ai", "level": "advanced"}
        self.assertIn("file", self.client.post(url, {**base, "kind": "download"}).json()["error"]["fields"])
        self.assertIn("video_url", self.client.post(url, {**base, "kind": "video"}).json()["error"]["fields"])
        response = self.client.post(url, {**base, "kind": "download", "file": pdf_file()}, format="multipart")
        self.assertEqual(response.status_code, 201, response.content)

    def test_path_order_and_progress(self):
        first, second = make_resource("Bases"), make_resource("Suite")
        hidden = make_resource("Brouillon", status="draft")
        editor = make_user(Role.EDITOR_IN_CHIEF)
        self.client.force_authenticate(editor)
        response = self.client.post(
            "/api/v1/learning/paths/",
            {"title": "Devenir dev web", "topic": "web", "level": "beginner", "status": "published",
             "resource_slugs": [second.slug, first.slug, hidden.slug]},
            format="json",
        )  # fmt: skip
        self.assertEqual(response.status_code, 201, response.content)
        path = LearningPath.objects.get()

        learner = make_user()
        self.client.force_authenticate(learner)
        self.client.put(f"/api/v1/learning/resources/{first.slug}/complete/")
        data = self.client.get(f"/api/v1/learning/paths/{path.slug}/").json()
        self.assertEqual([s["title"] for s in data["steps"]], ["Suite", "Bases"])  # brouillon masqué
        self.assertEqual(data["progress"], {"completed": 1, "total": 2})
        self.assertEqual([s["completed"] for s in data["steps"]], [False, True])

    def test_completion_requires_login(self):
        resource = make_resource("Bases")
        self.assertEqual(self.client.put(f"/api/v1/learning/resources/{resource.slug}/complete/").status_code, 401)
