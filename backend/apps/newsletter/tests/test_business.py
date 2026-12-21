"""Newsletter, formulaires, partenaires, publicité, recherche, statistiques, notifications."""

import re
from io import StringIO
from datetime import timedelta

from django.core import mail
from django.core.cache import cache
from django.core.management import call_command
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.accounts.roles import Role
from apps.advertising.models import AdCampaign
from apps.contact.models import ContactRequest
from apps.core.tests.utils import image_file, make_article, make_user, results
from apps.newsletter.models import Campaign, Subscriber
from apps.newsletter.services import make_token
from apps.notifications.services import notify
from apps.partnerships.models import Partner, PartnershipRequest


def token_from_mail(message):
    return re.search(r"token=([^\s&]+)", message.body).group(1)


class NewsletterTests(APITestCase):
    def test_double_opt_in(self):
        response = self.client.post("/api/v1/newsletter/subscribe/", {"email": "Awa@Exemple.test"})
        self.assertEqual(response.status_code, 202)
        self.assertEqual(Subscriber.objects.get().status, "pending")
        token = token_from_mail(mail.outbox[0])

        self.assertEqual(self.client.post("/api/v1/newsletter/confirm/", {"token": "faux"}).status_code, 400)
        self.client.post("/api/v1/newsletter/confirm/", {"token": token})
        self.assertEqual(Subscriber.objects.get().status, "confirmed")

        # Pas de doublon, et la réponse ne révèle pas que l'adresse est déjà inscrite.
        again = self.client.post("/api/v1/newsletter/subscribe/", {"email": "awa@exemple.test"})
        self.assertEqual((again.status_code, Subscriber.objects.count(), len(mail.outbox)), (202, 1, 1))

    def test_unsubscribe_token_cannot_confirm(self):
        subscriber = Subscriber.objects.create(email="a@exemple.test")
        response = self.client.post("/api/v1/newsletter/confirm/", {"token": make_token(subscriber, "unsubscribe")})
        self.assertEqual(response.status_code, 400)

    def test_campaign_sending(self):
        confirmed = Subscriber.objects.create(email="ok@exemple.test", status="confirmed")
        Subscriber.objects.create(email="attente@exemple.test")
        self.client.force_authenticate(make_user(Role.EDITOR_IN_CHIEF))
        campaign = self.client.post("/api/v1/newsletter/campaigns/", {"subject": "Hebdo", "body": "Bonjour"}).json()
        self.assertEqual(self.client.post(f"/api/v1/newsletter/campaigns/{campaign['id']}/send/").json()["recipient_count"], 1)
        call_command("send_newsletter", stdout=StringIO())

        self.assertEqual([m.to for m in mail.outbox], [[confirmed.email]])
        self.assertIn("List-Unsubscribe", mail.outbox[0].extra_headers)
        self.assertEqual(Campaign.objects.get().status, "sent")
        self.assertEqual(self.client.patch(f"/api/v1/newsletter/campaigns/{campaign['id']}/", {"subject": "X"}).status_code, 400)

        self.client.post("/api/v1/newsletter/unsubscribe/", {"token": token_from_mail(mail.outbox[0])})
        self.assertEqual(Subscriber.objects.get(pk=confirmed.pk).status, "unsubscribed")

    def test_management_is_restricted(self):
        self.client.force_authenticate(make_user(Role.JOURNALIST))
        self.assertEqual(self.client.get("/api/v1/newsletter/subscribers/").status_code, 403)


class InboxTests(APITestCase):
    def test_contact_form(self):
        payload = {"kind": "interview", "name": "Awa", "email": "awa@exemple.test", "subject": "Interview", "message": "Bonjour"}
        self.assertEqual(self.client.post("/api/v1/contact/", payload).status_code, 201)
        self.assertEqual(self.client.post("/api/v1/contact/", {**payload, "website": "spam.test"}).status_code, 201)
        self.assertEqual(ContactRequest.objects.count(), 1)  # le robot est écarté en silence

        self.assertEqual(self.client.get("/api/v1/contact/").status_code, 401)
        self.client.force_authenticate(make_user(Role.ADMIN))
        message = results(self.client.get("/api/v1/contact/"))[0]
        updated = self.client.patch(f"/api/v1/contact/{message['id']}/", {"status": "closed", "message": "modifié"}).json()
        self.assertEqual((updated["status"], updated["message"]), ("closed", "Bonjour"))

    def test_partnership_request_and_public_partners(self):
        payload = {"kind": "advertising", "name": "Kofi", "email": "k@acme.test", "company": "Acme", "message": "Pub"}
        self.assertEqual(self.client.post("/api/v1/partnerships/requests/", payload).status_code, 201)
        self.assertEqual(PartnershipRequest.objects.get().kind, "advertising")

        Partner.objects.create(name="Visible", is_public=True, contact_email="secret@acme.test")
        Partner.objects.create(name="Interne")
        partners = results(self.client.get("/api/v1/partners/"))
        self.assertEqual([p["name"] for p in partners], ["Visible"])
        self.assertNotIn("contact_email", partners[0])


class AdvertisingTests(APITestCase):
    URL = "/api/v1/promotions/"

    def setUp(self):
        self.partner = Partner.objects.create(name="Acme")
        self.admin = make_user(Role.ADMIN)

    def create(self, **extra):
        today = timezone.localdate()
        payload = {
            "name": "Lancement", "advertiser": "acme", "placement": "home_banner", "target_url": "https://acme.test",
            "starts_on": today.isoformat(), "ends_on": (today + timedelta(days=7)).isoformat(), "image": image_file(),
            **extra,
        }  # fmt: skip
        self.client.force_authenticate(self.admin)
        return self.client.post(self.URL, payload, format="multipart")

    def serve(self):
        self.client.force_authenticate(None)
        return self.client.get(f"{self.URL}serve/?placement=home_banner")

    def test_never_shown_before_approval(self):
        campaign = self.create().json()
        self.assertEqual(self.serve().status_code, 204)
        self.client.force_authenticate(self.admin)
        self.client.post(f"{self.URL}{campaign['id']}/submit/")
        self.assertEqual(self.serve().status_code, 204)
        self.client.force_authenticate(self.admin)
        self.client.post(f"{self.URL}{campaign['id']}/approve/")
        shown = self.serve().json()
        self.assertEqual(shown["advertiser"], "Acme")
        self.assertNotIn("budget", shown)

        # Changer le visuel d'une campagne validée la remet en validation.
        self.client.force_authenticate(self.admin)
        self.client.patch(f"{self.URL}{campaign['id']}/", {"target_url": "https://autre.test"})
        self.assertEqual(self.serve().status_code, 204)

    def test_expired_campaign_is_not_served(self):
        campaign = self.create().json()
        AdCampaign.objects.filter(pk=campaign["id"]).update(
            status="approved", starts_on=timezone.localdate() - timedelta(days=9), ends_on=timezone.localdate() - timedelta(days=1)
        )
        self.assertEqual(self.serve().status_code, 204)

    def test_click_statistics(self):
        cache.clear()
        campaign = self.create().json()
        AdCampaign.objects.filter(pk=campaign["id"]).update(status="approved")
        self.client.force_authenticate(None)
        for _ in range(2):
            self.client.post(f"{self.URL}{campaign['id']}/impression/")
        self.client.post(f"{self.URL}{campaign['id']}/click/")
        self.client.force_authenticate(self.admin)
        data = self.client.get(f"{self.URL}{campaign['id']}/").json()
        self.assertEqual((data["impressions"], data["clicks"], data["ctr"]), (1, 1, 100.0))
        self.assertEqual(self.client.get(f"{self.URL}{campaign['id']}/stats/").json()[0]["clicks"], 1)

    def test_management_is_admin_only(self):
        self.client.force_authenticate(make_user(Role.EDITOR_IN_CHIEF))
        self.assertEqual(self.client.get(self.URL).status_code, 403)


class SearchAndAnalyticsTests(APITestCase):
    def test_global_search_only_returns_public_content(self):
        make_article("L'IA au Sénégal")
        make_article("IA secrète", status="draft", published_at=None)
        data = self.client.get("/api/v1/search/?q=ia").json()
        self.assertEqual([a["title"] for a in data["articles"]], ["L'IA au Sénégal"])
        self.assertEqual(data["articles"][0]["url"], "/blog/lia-au-senegal")
        self.assertEqual(self.client.get("/api/v1/search/?q=a").status_code, 400)

    def test_overview(self):
        make_article()
        self.assertEqual(self.client.get("/api/v1/analytics/overview/").status_code, 401)
        self.client.force_authenticate(make_user(Role.JOURNALIST))
        self.assertEqual(self.client.get("/api/v1/analytics/overview/").status_code, 403)
        self.client.force_authenticate(make_user(Role.EDITOR_IN_CHIEF))
        data = self.client.get("/api/v1/analytics/overview/").json()
        self.assertEqual(data["totals"]["articles"], 1)
        self.assertEqual(data["top_articles"][0]["title"], "Un article")

    def test_site_settings(self):
        data = self.client.get("/api/v1/settings/").json()
        self.assertEqual(data["contact_email"], "ulbgroup8@gmail.com")
        self.client.force_authenticate(make_user(Role.EDITOR_IN_CHIEF))
        self.assertEqual(self.client.patch("/api/v1/settings/", {"x_url": "https://x.com/ulbtv"}).status_code, 403)


class NotificationAndPasswordTests(APITestCase):
    def test_notifications_are_private(self):
        awa, binta = make_user(email="awa@exemple.test"), make_user(email="binta@exemple.test")
        note = notify(awa, "comment", "Bonjour")
        self.client.force_authenticate(binta)
        self.assertEqual(results(self.client.get("/api/v1/notifications/")), [])
        self.assertEqual(self.client.post(f"/api/v1/notifications/{note.pk}/read/").status_code, 404)
        self.client.force_authenticate(awa)
        self.assertEqual(self.client.get("/api/v1/notifications/unread-count/").json(), {"unread": 1})
        self.client.post(f"/api/v1/notifications/{note.pk}/read/")
        self.assertEqual(self.client.get("/api/v1/notifications/unread-count/").json(), {"unread": 0})

    def test_password_reset(self):
        make_user(email="awa@exemple.test")
        unknown = self.client.post("/api/v1/auth/password/reset/", {"email": "inconnu@exemple.test"})
        known = self.client.post("/api/v1/auth/password/reset/", {"email": "awa@exemple.test"})
        self.assertEqual((unknown.status_code, known.status_code, unknown.json()), (202, 202, known.json()))
        self.assertEqual(len(mail.outbox), 1)

        uid = re.search(r"uid=([^&\s]+)", mail.outbox[0].body).group(1)
        token = re.search(r"token=([^&\s]+)", mail.outbox[0].body).group(1)
        url, new = "/api/v1/auth/password/reset/confirm/", "Karite-Neuf-2027"
        self.assertEqual(self.client.post(url, {"uid": uid, "token": "faux", "password": new}).status_code, 400)
        self.assertEqual(self.client.post(url, {"uid": uid, "token": token, "password": new}).status_code, 204)
        self.assertEqual(self.client.post(url, {"uid": uid, "token": token, "password": new}).status_code, 400)
        login = self.client.post("/api/v1/auth/token/", {"email": "awa@exemple.test", "password": new})
        self.assertEqual(login.status_code, 200)
