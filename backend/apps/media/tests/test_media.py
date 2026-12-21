from datetime import timedelta

from django.core.cache import cache
from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import SimpleTestCase
from django.utils import timezone
from rest_framework.test import APITestCase

from apps.accounts.roles import Role
from apps.analytics.models import DailyViews
from apps.categories.models import Category
from apps.core.embeds import player_for, validate_video_url
from apps.core.tests.utils import audio_file, make_user, results
from apps.livestreams.models import Livestream
from apps.media.models import Video
from apps.podcasts.models import PodcastEpisode, PodcastShow

YOUTUBE = "https://www.youtube.com/watch?v=dQw4w9WgXcQ"


class EmbedTests(SimpleTestCase):
    def test_known_players(self):
        for url in [YOUTUBE, "https://youtu.be/dQw4w9WgXcQ", "https://www.youtube.com/live/dQw4w9WgXcQ"]:
            self.assertEqual(player_for(url)["url"], "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ")
        self.assertEqual(player_for("https://vimeo.com/123456")["url"], "https://player.vimeo.com/video/123456")
        self.assertEqual(player_for("https://cdn.test/v.mp4")["provider"], "file")

    def test_unknown_or_insecure_links_are_refused(self):
        for url in ["https://pirate.test/page", "http://youtu.be/dQw4w9WgXcQ", "javascript:alert(1)"]:
            with self.assertRaises(ValidationError):
                validate_video_url(url)


def make_video(title="Vidéo", **extra):
    fields = {
        "video_url": YOUTUBE,
        "category": Category.objects.get(slug="startups"),
        "status": "published",
        **extra,
    }
    return Video.objects.create(title=title, **fields)


class VideoTests(APITestCase):
    URL = "/api/v1/videos/"

    def test_public_sees_only_published(self):
        make_video("En ligne")
        make_video("Brouillon", status="draft")
        make_video("Programmée", published_at=timezone.now() + timedelta(days=1))
        titles = [v["title"] for v in results(self.client.get(self.URL))]
        self.assertEqual(titles, ["En ligne"])
        self.assertEqual(self.client.get(f"{self.URL}brouillon/").status_code, 404)

        self.client.force_authenticate(make_user(Role.MEDIA_MANAGER))
        self.assertEqual(len(results(self.client.get(f"{self.URL}?scope=manage"))), 3)
        self.assertEqual(self.client.get(f"{self.URL}brouillon/").status_code, 200)

    def test_detail_exposes_player_and_thumbnail(self):
        data = self.client.get(f"{self.URL}{make_video().slug}/").json()
        self.assertEqual(data["player"]["provider"], "youtube")
        self.assertIn("i.ytimg.com", data["thumbnail_url"])

    def test_management_rights(self):
        payload = {"title": "Interview", "video_url": YOUTUBE, "category": "startups", "status": "published"}
        self.client.force_authenticate(make_user(Role.JOURNALIST))
        self.assertEqual(self.client.post(self.URL, payload).status_code, 403)
        self.client.force_authenticate(make_user(Role.MEDIA_MANAGER))
        response = self.client.post(self.URL, payload)
        self.assertEqual(response.status_code, 201, response.content)
        self.assertEqual(self.client.post(self.URL, {**payload, "video_url": "https://pirate.test"}).status_code, 400)

    def test_views_feed_daily_statistics(self):
        cache.clear()
        video = make_video()
        self.client.post(f"{self.URL}{video.slug}/view/")
        self.client.post(f"{self.URL}{video.slug}/view/")
        video.refresh_from_db()
        self.assertEqual(video.view_count, 1)
        self.assertEqual(DailyViews.objects.get(content="video").views, 1)

    def test_related(self):
        main = make_video("Principale")
        make_video("Même catégorie")
        make_video("Autre", category=Category.objects.get(slug="innovation"))
        titles = [v["title"] for v in self.client.get(f"{self.URL}{main.slug}/related/").json()]
        self.assertEqual(titles, ["Même catégorie"])


class PodcastTests(APITestCase):
    def setUp(self):
        self.show = PodcastShow.objects.create(
            title="Tech Talk", category=Category.objects.get(slug="startups"), status="published"
        )

    def test_published_episode_requires_audio(self):
        self.client.force_authenticate(make_user(Role.MEDIA_MANAGER))
        payload = {"title": "Épisode 1", "show": "tech-talk", "number": 1, "status": "published"}
        self.assertIn("audio_file", self.client.post("/api/v1/podcasts/episodes/", payload).json()["error"]["fields"])
        response = self.client.post(
            "/api/v1/podcasts/episodes/", {**payload, "audio_file": audio_file()}, format="multipart"
        )
        self.assertEqual(response.status_code, 201, response.content)
        self.assertTrue(response.json()["audio"].endswith(".mp3"))

    def test_rejects_fake_audio(self):
        self.client.force_authenticate(make_user(Role.MEDIA_MANAGER))
        fake = SimpleUploadedFile("episode.mp3", b"MZ executable deguise", content_type="audio/mpeg")
        payload = {"title": "Épisode", "show": "tech-talk", "number": 2, "audio_file": fake}
        self.assertEqual(self.client.post("/api/v1/podcasts/episodes/", payload, format="multipart").status_code, 400)

    def test_episodes_of_hidden_shows_are_hidden(self):
        hidden = PodcastShow.objects.create(title="Secret", category=self.show.category)
        PodcastEpisode.objects.create(title="Visible", show=self.show, number=1, audio_url="https://a.test/1.mp3", status="published")
        PodcastEpisode.objects.create(title="Caché", show=hidden, number=1, audio_url="https://a.test/2.mp3", status="published")
        titles = [e["title"] for e in results(self.client.get("/api/v1/podcasts/episodes/"))]
        self.assertEqual(titles, ["Visible"])
        shows = results(self.client.get("/api/v1/podcasts/shows/"))
        self.assertEqual([(s["title"], s["episode_count"]) for s in shows], [("Tech Talk", 1)])


class LivestreamTests(APITestCase):
    URL = "/api/v1/lives/"

    def setUp(self):
        self.live = Livestream.objects.create(
            title="Direct", starts_at=timezone.now() + timedelta(hours=1), stream_url=YOUTUBE,
            replay_url="https://vimeo.com/42", status="published",
        )  # fmt: skip

    def test_lifecycle(self):
        detail = f"{self.URL}{self.live.slug}/"
        self.assertEqual(self.client.post(f"{detail}start/").status_code, 401)
        self.client.force_authenticate(make_user(Role.MEDIA_MANAGER))
        self.assertEqual(self.client.post(f"{detail}end/").status_code, 409)
        self.assertEqual(self.client.post(f"{detail}start/").json()["state"], "live")
        self.assertEqual(results(self.client.get(f"{self.URL}?state=live"))[0]["title"], "Direct")
        ended = self.client.post(f"{detail}end/").json()
        self.assertEqual((ended["state"], ended["has_replay"]), ("ended", True))
        self.assertEqual(ended["player"]["provider"], "vimeo")

    def test_state_cannot_be_forced(self):
        self.client.force_authenticate(make_user(Role.MEDIA_MANAGER))
        self.client.patch(f"{self.URL}{self.live.slug}/", {"state": "ended"})
        self.live.refresh_from_db()
        self.assertEqual(self.live.state, "scheduled")
