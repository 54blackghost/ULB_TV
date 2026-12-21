from io import BytesIO

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone
from PIL import Image

from apps.accounts.roles import Role
from apps.blogs.models import Article, Author
from apps.categories.models import Category

PASSWORD = "Baobab-Solide-2026"


def make_user(role=Role.USER, email=None, **extra):
    return get_user_model().objects.create_user(
        email=email or f"{role}@exemple.test",
        password=PASSWORD,
        role=role,
        **{"first_name": "Awa", "last_name": "Test", **extra},
    )


def make_article(title="Un article", author=None, **extra):
    fields = {
        "excerpt": "Résumé",
        "body": "Contenu",
        "category": Category.objects.get(slug="startups"),
        "status": Article.Status.PUBLISHED,
        "published_at": timezone.now(),
        **extra,
    }
    author = author or Author.objects.get_or_create(name="Rédaction")[0]
    return Article.objects.create(title=title, author=author, **fields)


def image_file(name="image.png", image_format="PNG"):
    buffer = BytesIO()
    Image.new("RGB", (10, 10), "blue").save(buffer, image_format)
    return SimpleUploadedFile(name, buffer.getvalue(), content_type=f"image/{image_format.lower()}")


def audio_file(name="episode.mp3"):
    return SimpleUploadedFile(name, b"ID3" + b"\x00" * 64, content_type="audio/mpeg")


def pdf_file(name="guide.pdf"):
    return SimpleUploadedFile(name, b"%PDF-1.4\n" + b"\x00" * 64, content_type="application/pdf")


def results(response):
    """Éléments d'une réponse, paginée ou non."""
    data = response.json()
    return data["results"] if isinstance(data, dict) and "results" in data else data
