from datetime import timedelta

from django.utils import timezone
from rest_framework.test import APITestCase

from apps.accounts.roles import Role
from apps.comments.models import Comment
from apps.core.tests.utils import make_article, make_user
from apps.notifications.models import Notification

URL = "/api/v1/comments/"


class CommentTests(APITestCase):
    def setUp(self):
        self.article = make_article()
        self.awa = make_user(email="awa@exemple.test")
        self.binta = make_user(email="binta@exemple.test", first_name="Binta")

    def post(self, user, body="Très bon article", **extra):
        self.client.force_authenticate(user)
        return self.client.post(URL, {"article": self.article.slug, "body": body, **extra}, format="json")

    def thread(self, user=None):
        self.client.force_authenticate(user)
        return self.client.get(f"{URL}?article={self.article.slug}").json()["results"]

    def test_anonymous_reads_but_cannot_write(self):
        self.assertEqual(self.client.get(f"{URL}?article={self.article.slug}").status_code, 200)
        self.assertEqual(self.client.post(URL, {"article": self.article.slug, "body": "x"}).status_code, 401)

    def test_drafts_cannot_be_commented(self):
        draft = make_article("Brouillon", status="draft", published_at=None)
        self.client.force_authenticate(self.awa)
        response = self.client.post(URL, {"article": draft.slug, "body": "x"})
        self.assertIn("article", response.json()["error"]["fields"])

    def test_replies_stay_one_level_deep_and_notify(self):
        parent = self.post(self.awa).json()["id"]
        reply = self.post(self.binta, "Merci !", parent=parent).json()["id"]
        self.post(self.awa, "Réponse à la réponse", parent=reply)
        thread = self.thread()
        self.assertEqual(len(thread), 1)
        self.assertEqual([r["body"] for r in thread[0]["replies"]], ["Merci !", "Réponse à la réponse"])
        self.assertEqual(Notification.objects.filter(user=self.awa).count(), 1)
        self.assertNotIn("email", str(thread))  # l'adresse des membres n'est jamais publiée

    def test_spam_protections(self):
        first = self.post(self.awa)
        self.assertEqual(first.status_code, 201, first.content)
        self.assertEqual(self.post(self.awa).status_code, 400)  # doublon
        links = "Voir https://a.test https://b.test https://c.test"
        self.assertEqual(self.post(self.awa, links).json()["status"], "pending")
        self.assertEqual(len(self.thread()), 1)  # le message en attente est caché aux autres
        self.assertEqual(len(self.thread(self.awa)), 2)  # mais visible par son auteur

    def test_reports_hide_comment_until_moderation(self):
        comment = self.post(self.awa).json()["id"]
        for number in range(3):
            self.client.force_authenticate(make_user(email=f"r{number}@exemple.test"))
            self.client.post(f"{URL}{comment}/report/", {"reason": "spam"})
        self.assertEqual(Comment.objects.get(pk=comment).status, "pending")
        self.assertEqual(self.thread(), [])

        self.client.force_authenticate(self.binta)
        self.assertEqual(self.client.get(f"{URL}moderation/").status_code, 403)
        self.client.force_authenticate(make_user(Role.MODERATOR))
        queue = self.client.get(f"{URL}moderation/").json()["results"]
        self.assertEqual((queue[0]["id"], queue[0]["open_reports"]), (comment, 3))
        self.client.post(f"{URL}{comment}/approve/")
        self.assertEqual(len(self.thread()), 1)

    def test_owner_edits_soon_and_deletes_softly(self):
        comment = self.post(self.awa).json()["id"]
        self.client.force_authenticate(self.binta)
        self.assertEqual(self.client.patch(f"{URL}{comment}/", {"body": "piraté"}).status_code, 403)

        self.client.force_authenticate(self.awa)
        self.assertEqual(self.client.patch(f"{URL}{comment}/", {"body": "corrigé"}).json()["body"], "corrigé")
        Comment.objects.filter(pk=comment).update(created_at=timezone.now() - timedelta(hours=1))
        self.assertEqual(self.client.patch(f"{URL}{comment}/", {"body": "trop tard"}).status_code, 400)

        self.post(self.binta, "Une réponse", parent=comment)
        self.client.force_authenticate(self.awa)
        self.assertEqual(self.client.delete(f"{URL}{comment}/").status_code, 204)
        thread = self.thread()
        self.assertEqual((thread[0]["body"], thread[0]["author"]), ("Ce commentaire a été retiré.", None))
        self.assertEqual(len(thread[0]["replies"]), 1)

    def test_likes(self):
        comment = self.post(self.awa).json()["id"]
        self.client.force_authenticate(self.binta)
        self.client.put(f"{URL}{comment}/like/")
        data = self.client.put(f"{URL}{comment}/like/").json()
        self.assertEqual((data["like_count"], data["liked"]), (1, True))
