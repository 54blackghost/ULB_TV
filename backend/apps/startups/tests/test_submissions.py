"""Fiches proposées par la communauté : startups, événements, créateurs."""

from datetime import timedelta

from django.utils import timezone
from rest_framework.test import APITestCase

from apps.accounts.roles import Role
from apps.core.tests.utils import image_file, make_article, make_user, results
from apps.creators.models import CreatorProfile
from apps.events.models import Event
from apps.notifications.models import Notification
from apps.startups.models import Startup

STARTUP = {
    "name": "Baobab Pay",
    "tagline": "Paiement mobile",
    "description": "Paiements pour tous.",
    "country": "CM",
    "sector": "fintech",
    "founders": "Awa Ndiaye",
}


class StartupWorkflowTests(APITestCase):
    URL = "/api/v1/startups/"

    def setUp(self):
        self.member = make_user()
        self.editor = make_user(Role.EDITOR_IN_CHIEF)

    def submit(self, **extra):
        self.client.force_authenticate(self.member)
        return self.client.post(self.URL, {**STARTUP, **extra})

    def test_mine_lists_only_own_submissions_even_for_managers(self):
        slug = self.submit().json()["slug"]
        self.client.force_authenticate(self.editor)
        self.client.post(self.URL, {**STARTUP, "name": "Editor Startup"})
        self.assertEqual(len(results(self.client.get(f"{self.URL}?scope=manage"))), 2)
        self.assertEqual([item["name"] for item in results(self.client.get(f"{self.URL}?mine=1"))], ["Editor Startup"])

        self.client.force_authenticate(self.member)
        mine = results(self.client.get(f"{self.URL}?mine=1"))
        self.assertEqual([(item["slug"], item["status"]) for item in mine], [(slug, "pending")])

        self.client.force_authenticate(None)  # sans compte, le filtre est ignoré : liste publique
        public = results(self.client.get(f"{self.URL}?mine=1"))
        self.assertEqual([item["name"] for item in public], ["Editor Startup"])

    def test_submission_requires_account(self):
        self.assertEqual(self.client.post(self.URL, STARTUP).status_code, 401)

    def test_pending_until_approved(self):
        response = self.submit()
        self.assertEqual((response.status_code, response.json()["status"]), (201, "pending"))
        slug = response.json()["slug"]

        self.client.force_authenticate(None)
        self.assertEqual(results(self.client.get(self.URL)), [])
        self.assertEqual(self.client.get(f"{self.URL}{slug}/").status_code, 404)

        self.client.force_authenticate(self.member)  # le membre suit sa propre fiche
        self.assertEqual(results(self.client.get(f"{self.URL}?scope=manage"))[0]["slug"], slug)

        self.client.force_authenticate(self.member)
        self.assertEqual(self.client.post(f"{self.URL}{slug}/approve/").status_code, 403)
        self.client.force_authenticate(self.editor)
        self.assertEqual(self.client.post(f"{self.URL}{slug}/approve/").json()["status"], "approved")
        self.assertEqual(Notification.objects.get(user=self.member).url, f"/startups/{slug}")

        self.client.force_authenticate(None)
        self.assertEqual(results(self.client.get(self.URL))[0]["name"], "Baobab Pay")
        self.client.force_authenticate(self.member)  # une fiche en ligne ne se modifie plus seul
        self.assertEqual(self.client.patch(f"{self.URL}{slug}/", {"tagline": "X"}).status_code, 403)

    def test_rejection_reason_is_private_and_edit_resubmits(self):
        slug = self.submit().json()["slug"]
        self.client.force_authenticate(self.editor)
        self.client.post(f"{self.URL}{slug}/reject/", {"note": "Site introuvable"})

        self.client.force_authenticate(make_user(email="autre@exemple.test"))
        self.assertEqual(self.client.patch(f"{self.URL}{slug}/", {"tagline": "X"}).status_code, 404)

        self.client.force_authenticate(self.member)
        data = self.client.get(f"{self.URL}{slug}/").json()
        self.assertEqual((data["status"], data["review_note"]), ("rejected", "Site introuvable"))
        data = self.client.patch(f"{self.URL}{slug}/", {"website": "https://baobab.test"}).json()
        self.assertEqual((data["status"], data["review_note"]), ("pending", ""))

    def test_members_cannot_set_editorial_fields(self):
        response = self.submit(is_verified=True, is_featured=True)
        self.assertEqual(set(response.json()["error"]["fields"]), {"is_verified", "is_featured"})

    def test_filters_and_logo_upload(self):
        self.client.force_authenticate(self.editor)  # créée par l'équipe : en ligne directement
        response = self.client.post(self.URL, {**STARTUP, "logo": image_file()}, format="multipart")
        self.assertEqual(response.json()["status"], "approved")
        Startup.objects.create(**{**STARTUP, "name": "Sahel Solar", "country": "SN", "sector": "energy"}, status="approved")
        self.client.force_authenticate(None)
        self.assertEqual([s["name"] for s in results(self.client.get(f"{self.URL}?country=SN"))], ["Sahel Solar"])
        self.assertEqual([s["name"] for s in results(self.client.get(f"{self.URL}?sector=fintech"))], ["Baobab Pay"])

    def test_only_public_articles_are_linked(self):
        startup = Startup.objects.create(**STARTUP, status="approved")
        startup.articles.add(make_article("Interview"), make_article("Brouillon", status="draft", published_at=None))
        articles = self.client.get(f"{self.URL}{startup.slug}/").json()["articles"]
        self.assertEqual([a["title"] for a in articles], ["Interview"])


class EventTests(APITestCase):
    URL = "/api/v1/events/"

    def make(self, name, days, **extra):
        start = timezone.now() + timedelta(days=days)
        fields = {"kind": "conference", "description": "-", "organizer": "ULB", "city": "Douala", "status": "approved"}
        return Event.objects.create(name=name, starts_at=start, ends_at=start + timedelta(hours=3), **{**fields, **extra})

    def test_upcoming_and_past(self):
        self.make("Passé", -10)
        self.make("Bientôt", 2)
        self.make("Plus tard", 20)
        upcoming = [e["name"] for e in results(self.client.get(f"{self.URL}?period=upcoming"))]
        self.assertEqual(upcoming, ["Bientôt", "Plus tard"])
        self.assertEqual([e["name"] for e in results(self.client.get(f"{self.URL}?period=past"))], ["Passé"])

    def test_calendar_range(self):
        self.make("Dans la plage", 5)
        self.make("Hors plage", 40)
        start = (timezone.localdate() + timedelta(days=1)).isoformat()
        end = (timezone.localdate() + timedelta(days=30)).isoformat()
        names = [e["name"] for e in results(self.client.get(f"{self.URL}?starts_after={start}&starts_before={end}"))]
        self.assertEqual(names, ["Dans la plage"])

    def test_submission_validation(self):
        self.client.force_authenticate(make_user())
        start = timezone.now() + timedelta(days=3)
        payload = {
            "name": "Hackathon", "kind": "hackathon", "description": "-", "organizer": "Club",
            "starts_at": start.isoformat(), "ends_at": (start - timedelta(hours=1)).isoformat(),
        }  # fmt: skip
        fields = self.client.post(self.URL, payload).json()["error"]["fields"]
        self.assertIn("ends_at", fields)
        payload["ends_at"] = (start + timedelta(hours=5)).isoformat()
        self.assertIn("city", self.client.post(self.URL, payload).json()["error"]["fields"])
        self.assertEqual(self.client.post(self.URL, {**payload, "is_online": True}).status_code, 201)


class CreatorTests(APITestCase):
    URL = "/api/v1/creators/"
    PROFILE = {"name": "Awa", "headline": "Designer", "bio": "Bio", "country": "SN", "field": "designer"}

    def test_one_profile_per_member_and_projects(self):
        member = make_user()
        self.client.force_authenticate(member)
        response = self.client.post(self.URL, {**self.PROFILE, "skills": ["Figma", "Figma", " UX "]}, format="json")
        self.assertEqual(response.json()["skills"], ["Figma", "UX"])
        self.assertEqual(self.client.post(self.URL, self.PROFILE, format="json").status_code, 400)

        slug = response.json()["slug"]
        CreatorProfile.objects.filter(slug=slug).update(status="rejected")
        project = self.client.post(f"{self.URL}{slug}/projects/", {"title": "Appli"})
        self.assertEqual(project.status_code, 201)
        self.assertEqual(CreatorProfile.objects.get(slug=slug).status, "pending")
        self.assertEqual(self.client.delete(f"{self.URL}{slug}/projects/{project.json()['id']}/").status_code, 204)
