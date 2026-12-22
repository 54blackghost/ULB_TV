from unittest.mock import patch

from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase, override_settings
from rest_framework.test import APITestCase
from rest_framework.throttling import ScopedRateThrottle

from apps.core.tests.utils import image_file
from apps.core.validators import validate_image


class HealthAndDocsTests(APITestCase):
    def test_health(self):
        response = self.client.get("/api/v1/health/")
        self.assertEqual(response.json(), {"status": "ok"})

    def test_schema_is_generated(self):
        response = self.client.get("/api/v1/schema/")
        self.assertEqual(response.status_code, 200)
        self.assertIn(b"/api/v1/articles/{slug}/publish/", response.content)

    def test_choices(self):
        data = self.client.get("/api/v1/choices/").json()
        self.assertIn({"value": "CM", "label": "Cameroun"}, data["countries"])
        self.assertEqual(data["learning_levels"][0], {"value": "beginner", "label": "Débutant"})
        self.assertIn({"value": "editor_in_chief", "label": "Rédacteur en chef"}, data["roles"])
        self.assertIn("video", [item["value"] for item in data["ad_formats"]])

    def test_errors_share_one_format(self):
        error = self.client.get("/api/v1/articles/inconnu/").json()["error"]
        self.assertEqual(error["code"], "not_found")
        self.assertEqual(error["fields"], {})

    def test_login_is_throttled(self):
        cache.clear()
        with patch.object(ScopedRateThrottle, "THROTTLE_RATES", {"login": "2/min"}):
            codes = [
                self.client.post("/api/v1/auth/token/", {"email": "x@y.test", "password": "z"}).status_code
                for _ in range(3)
            ]
        cache.clear()
        self.assertEqual(codes, [401, 401, 429])

    def test_cors_only_allows_configured_origins(self):
        with override_settings(CORS_ALLOWED_ORIGINS=["https://ulbtv.test"]):
            allowed = self.client.get("/api/v1/health/", HTTP_ORIGIN="https://ulbtv.test")
            refused = self.client.get("/api/v1/health/", HTTP_ORIGIN="https://pirate.test")
        self.assertEqual(allowed["Access-Control-Allow-Origin"], "https://ulbtv.test")
        self.assertNotIn("Access-Control-Allow-Origin", refused)


class ImageValidatorTests(SimpleTestCase):
    def test_accepts_supported_formats(self):
        for image_format in ["PNG", "JPEG", "WEBP"]:
            validate_image(image_file(image_format=image_format))

    def test_rejects_other_formats(self):
        with self.assertRaises(ValidationError):
            validate_image(image_file("image.png", "GIF"))

    def test_rejects_disguised_file(self):
        with self.assertRaises(ValidationError):
            validate_image(SimpleUploadedFile("photo.png", b"<script>alert(1)</script>"))

    @override_settings(MAX_IMAGE_SIZE_MB=0)
    def test_rejects_large_file(self):
        with self.assertRaises(ValidationError):
            validate_image(image_file())
