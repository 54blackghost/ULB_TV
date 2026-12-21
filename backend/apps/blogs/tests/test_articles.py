from datetime import timedelta

from django.core.cache import cache
from django.db import IntegrityError, transaction
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.accounts.roles import Role
from apps.blogs.models import Article, Author
from apps.categories.models import Category, Tag
from apps.core.tests.utils import image_file, make_article, make_user

URL = "/api/v1/articles/"


class ArticleModelTests(APITestCase):
    def test_slug_is_unique_and_stable(self):
        first, second = make_article("L'IA en Afrique"), make_article("L'IA en Afrique")
        self.assertEqual((first.slug, second.slug), ("lia-en-afrique", "lia-en-afrique-2"))
        first.title = "Nouveau titre"
        first.save()
        self.assertEqual(first.slug, "lia-en-afrique")

    def test_reading_time(self):
        self.assertEqual(make_article(body="mot " * 401).reading_time, 3)

    def test_database_refuses_inconsistent_articles(self):
        for bad in [{"published_at": None}, {"is_sponsored": True}]:
            with self.assertRaises(IntegrityError), transaction.atomic():
                make_article(**bad)


class PublicArticleTests(APITestCase):
    def setUp(self):
        cache.clear()

    def titles(self, query=""):
        response = self.client.get(f"{URL}{query}")
        self.assertEqual(response.status_code, 200, response.content)
        return [item["title"] for item in response.json()["results"]]

    def test_only_visible_articles_are_listed(self):
        now = timezone.now()
        make_article("En ligne")
        make_article("Programmé échu", status="scheduled", published_at=now - timedelta(minutes=1))
        hidden = [
            make_article("Programmé futur", status="scheduled", published_at=now + timedelta(days=1)),
            make_article("Brouillon", status="draft", published_at=None),
            make_article("Relecture", status="in_review", published_at=None),
            make_article("Archivé", status="archived"),
        ]
        self.assertCountEqual(self.titles(), ["En ligne", "Programmé échu"])
        self.assertCountEqual(self.titles("?scope=manage"), ["En ligne", "Programmé échu"])
        for article in hidden:
            self.assertEqual(self.client.get(f"{URL}{article.slug}/").status_code, 404)

    def test_filters_search_and_ordering(self):
        awa = Author.objects.create(name="Awa Ndiaye")
        ai = Category.objects.get(slug="intelligence-artificielle")
        make_article("Mobile money", view_count=5)
        tagged = make_article("Modèles de langue", author=awa, category=ai, view_count=50, is_featured=True)
        tagged.tags.add(Tag.objects.create(name="LLM"), Tag.objects.create(name="NLP"))
        for query in [
            "?category=intelligence-artificielle",
            "?tag=llm",
            "?author=awa-ndiaye",
            "?featured=true",
            "?search=langue",
            "?search=ndiaye",
        ]:
            self.assertEqual(self.titles(query), ["Modèles de langue"], query)
        self.assertEqual(self.titles("?ordering=-view_count"), ["Modèles de langue", "Mobile money"])

    def test_pagination(self):
        for number in range(3):
            make_article(f"Article {number}")
        page = self.client.get(f"{URL}?page_size=2").json()
        self.assertEqual((page["count"], len(page["results"])), (3, 2))
        self.assertIsNotNone(page["next"])

    def test_list_query_count_does_not_grow(self):
        for number in range(6):
            make_article(f"Article {number}").tags.add(Tag.objects.create(name=f"t{number}"))
        with self.assertNumQueries(3):  # total, articles, tags
            self.client.get(URL)

    def test_related_articles_rank_shared_tags_first(self):
        tag = Tag.objects.create(name="Fintech")
        other = Category.objects.get(slug="innovation")
        main = make_article("Principal")
        main.tags.add(tag)
        make_article("Même catégorie")
        make_article("Même tag", category=other).tags.add(tag)
        make_article("Sans rapport", category=other)
        titles = [item["title"] for item in self.client.get(f"{URL}{main.slug}/related/").json()]
        self.assertEqual(titles, ["Même tag", "Même catégorie"])

    def test_views_are_counted_once_per_visitor(self):
        article = make_article()
        for address in ["10.0.0.1", "10.0.0.1", "10.0.0.2"]:
            response = self.client.post(f"{URL}{article.slug}/view/", REMOTE_ADDR=address)
            self.assertEqual(response.status_code, 204)
        article.refresh_from_db()
        self.assertEqual(article.view_count, 2)


class EditorialWorkflowTests(APITestCase):
    def setUp(self):
        self.journalist = make_user(Role.JOURNALIST)
        self.editor = make_user(Role.EDITOR_IN_CHIEF)
        self.data = {"title": "Enquête", "excerpt": "Chapô", "body": "Texte", "category": "startups"}

    def as_user(self, user):
        self.client.force_authenticate(user)

    def create(self, **extra):
        return self.client.post(URL, {**self.data, **extra}, format="json")

    def test_only_writers_can_create(self):
        self.assertEqual(self.create().status_code, 401)
        for role in [Role.USER, Role.PARTNER, Role.MODERATOR, Role.MEDIA_MANAGER]:
            self.as_user(make_user(role))
            self.assertEqual(self.create().status_code, 403, role)

    def test_full_workflow(self):
        self.as_user(self.journalist)
        response = self.create(status="published")
        self.assertEqual(response.status_code, 201, response.content)
        article = response.json()
        self.assertEqual(article["status"], "draft")  # le statut envoyé est ignoré
        detail = f"{URL}{article['slug']}/"

        self.assertEqual(self.client.post(f"{detail}publish/").status_code, 403)
        self.assertEqual(self.client.post(f"{detail}submit/").json()["status"], "in_review")
        self.assertEqual(self.client.post(f"{detail}submit/").status_code, 409)

        self.as_user(self.editor)
        self.assertEqual(self.client.post(f"{detail}publish/").json()["status"], "published")

        self.as_user(None)
        self.assertEqual(self.client.get(detail).status_code, 200)

        self.as_user(self.journalist)
        self.assertEqual(self.client.patch(detail, {"title": "Piraté"}).status_code, 403)
        self.assertEqual(self.client.delete(detail).status_code, 403)

        self.as_user(self.editor)
        self.assertEqual(self.client.post(f"{detail}archive/").json()["status"], "archived")
        self.as_user(None)
        self.assertEqual(self.client.get(detail).status_code, 404)

    def test_scheduling(self):
        article = make_article(status="draft", published_at=None)
        self.as_user(self.editor)
        when = (timezone.now() + timedelta(days=2)).isoformat()
        response = self.client.post(f"{URL}{article.slug}/publish/", {"published_at": when})
        self.assertEqual(response.json()["status"], "scheduled")
        self.assertFalse(Article.objects.published().exists())

    def test_writers_do_not_see_each_other_drafts(self):
        self.as_user(self.journalist)
        slug = self.create().json()["slug"]
        self.assertEqual(self.client.get(f"{URL}?scope=manage").json()["count"], 1)
        self.assertEqual(self.client.get(URL).json()["count"], 0)

        self.as_user(make_user(Role.AUTHOR))
        self.assertEqual(self.client.get(f"{URL}?scope=manage").json()["count"], 0)
        self.assertEqual(self.client.patch(f"{URL}{slug}/", {"title": "X"}).status_code, 404)

    def test_editor_only_fields(self):
        self.as_user(self.journalist)
        response = self.create(is_featured=True)
        self.assertIn("is_featured", response.json()["error"]["fields"])
        self.as_user(self.editor)
        self.assertIn("sponsor_name", self.create(is_sponsored=True).json()["error"]["fields"])
        self.assertEqual(self.create(is_sponsored=True, sponsor_name="Acme").status_code, 201)

    def test_cover_and_gallery_upload(self):
        self.as_user(self.journalist)
        response = self.client.post(URL, {**self.data, "cover": image_file()}, format="multipart")
        self.assertEqual(response.status_code, 201, response.content)
        self.assertIn("/articles/", response.json()["cover"])

        gallery = f"{URL}{response.json()['slug']}/images/"
        bad = self.client.post(gallery, {"image": image_file("x.png", "GIF")}, format="multipart")
        self.assertEqual(bad.status_code, 400)
        good = self.client.post(gallery, {"image": image_file()}, format="multipart")
        self.assertEqual(good.status_code, 201)
        self.assertEqual(self.client.delete(f"{gallery}{good.json()['id']}/").status_code, 204)


class ReaderInteractionTests(APITestCase):
    def setUp(self):
        self.article = make_article()
        self.detail = f"{URL}{self.article.slug}/"

    def test_reactions_and_saves_require_login(self):
        self.assertEqual(self.client.put(f"{self.detail}reaction/").status_code, 401)
        self.assertEqual(self.client.put(f"{self.detail}save/").status_code, 401)
        self.assertEqual(self.client.get(f"{URL}saved/").status_code, 401)

    def test_one_reaction_per_user(self):
        self.client.force_authenticate(make_user())
        self.client.put(f"{self.detail}reaction/", {"kind": "like"})
        data = self.client.put(f"{self.detail}reaction/", {"kind": "inspiring"}).json()
        self.assertEqual((data["reaction_count"], data["my_reaction"]), (1, "inspiring"))
        self.assertEqual(self.client.delete(f"{self.detail}reaction/").json()["reaction_count"], 0)

    def test_saved_articles_are_personal(self):
        self.client.force_authenticate(make_user())
        self.client.put(f"{self.detail}save/")
        self.client.put(f"{self.detail}save/")
        self.assertTrue(self.client.get(self.detail).json()["is_saved"])
        self.assertEqual(self.client.get(f"{URL}saved/").json()["count"], 1)
        self.client.force_authenticate(make_user(Role.PARTNER))
        self.assertEqual(self.client.get(f"{URL}saved/").json()["count"], 0)

    def test_drafts_cannot_receive_interactions(self):
        draft = make_article("Secret", status="draft", published_at=None)
        self.client.force_authenticate(make_user())
        self.assertEqual(self.client.put(f"{URL}{draft.slug}/reaction/").status_code, 404)
        self.assertEqual(self.client.post(f"{URL}{draft.slug}/view/").status_code, 404)


class AuthorTests(APITestCase):
    def test_public_read_and_protected_delete(self):
        author = make_article().author
        url = f"/api/v1/authors/{author.slug}/"
        self.assertEqual(self.client.get(url).status_code, 200)
        self.client.force_authenticate(make_user(Role.JOURNALIST))
        self.assertEqual(self.client.delete(url).status_code, 403)
        self.client.force_authenticate(make_user(Role.ADMIN))
        self.assertEqual(self.client.delete(url).status_code, 409)


class RelatedWithoutTagsTests(APITestCase):
    def test_same_category_is_enough(self):
        main = make_article("Principal")
        make_article("Voisin")
        titles = [item["title"] for item in self.client.get(f"{URL}{main.slug}/related/").json()]
        self.assertEqual(titles, ["Voisin"])
