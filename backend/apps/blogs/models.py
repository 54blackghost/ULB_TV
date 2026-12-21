import math

from django.conf import settings
from django.db import models
from django.db.models import Q
from django.utils import timezone

from apps.categories.models import Category, Tag
from apps.core.models import TimeStampedModel
from apps.core.slugs import unique_slug
from apps.core.validators import validate_image

WORDS_PER_MINUTE = 200


class Author(TimeStampedModel):
    """Signature publique. Peut exister sans compte (contributeur invité)."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        verbose_name="compte",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="author_profile",
    )
    name = models.CharField("nom public", max_length=120)
    slug = models.SlugField(max_length=140, unique=True, blank=True)
    job_title = models.CharField("fonction", max_length=120, blank=True)
    bio = models.TextField("biographie", blank=True)
    avatar = models.ImageField(upload_to="authors/", blank=True, validators=[validate_image])
    website = models.URLField("site web", blank=True)
    linkedin = models.URLField(blank=True)

    class Meta:
        verbose_name = "auteur"
        ordering = ["name"]

    def __str__(self):
        return self.name

    def save(self, *args, **kwargs):
        if not self.slug:
            self.slug = unique_slug(self, self.name)
        super().save(*args, **kwargs)

    @classmethod
    def for_user(cls, user):
        """Renvoie la signature d'un compte, en la créant à la première publication."""
        author, _ = cls.objects.get_or_create(
            user=user, defaults={"name": user.get_full_name() or "Rédaction ULB TV"}
        )
        return author


class ArticleQuerySet(models.QuerySet):
    def published(self):
        """Articles visibles du public.

        Un article programmé devient visible dès que sa date est passée : aucune
        tâche planifiée n'est nécessaire.
        """
        return self.filter(
            status__in=[Article.Status.PUBLISHED, Article.Status.SCHEDULED],
            published_at__lte=timezone.now(),
        )

    def for_listing(self):
        return self.select_related("author", "category").prefetch_related("tags")

    def with_reactions(self):
        return self.annotate(reaction_count=models.Count("reactions", distinct=True))


class Article(TimeStampedModel):
    class Status(models.TextChoices):
        DRAFT = "draft", "Brouillon"
        IN_REVIEW = "in_review", "En relecture"
        SCHEDULED = "scheduled", "Programmé"
        PUBLISHED = "published", "Publié"
        ARCHIVED = "archived", "Archivé"

    title = models.CharField("titre", max_length=180)
    slug = models.SlugField(max_length=200, unique=True, blank=True)
    excerpt = models.CharField("chapô", max_length=320)
    body = models.TextField("contenu", help_text="Format Markdown. Le HTML n'est pas interprété.")
    cover = models.ImageField(
        "image de couverture", upload_to="articles/%Y/%m/", blank=True, validators=[validate_image]
    )
    cover_alt = models.CharField("description de l'image", max_length=180, blank=True)

    author = models.ForeignKey(
        Author, verbose_name="auteur", on_delete=models.PROTECT, related_name="articles"
    )
    category = models.ForeignKey(
        Category, verbose_name="catégorie", on_delete=models.PROTECT, related_name="articles"
    )
    tags = models.ManyToManyField(Tag, blank=True, related_name="articles")

    status = models.CharField(
        "statut", max_length=12, choices=Status.choices, default=Status.DRAFT
    )
    published_at = models.DateTimeField("date de publication", null=True, blank=True)
    is_featured = models.BooleanField("à la une", default=False)
    is_sponsored = models.BooleanField("sponsorisé", default=False)
    sponsor_name = models.CharField("sponsor", max_length=120, blank=True)

    meta_title = models.CharField("titre SEO", max_length=70, blank=True)
    meta_description = models.CharField("description SEO", max_length=160, blank=True)

    reading_time = models.PositiveSmallIntegerField("lecture (min)", default=1, editable=False)
    view_count = models.PositiveIntegerField("vues", default=0, editable=False)

    objects = ArticleQuerySet.as_manager()

    class Meta:
        verbose_name = "article"
        ordering = ["-published_at", "-created_at"]
        indexes = [
            models.Index(fields=["status", "-published_at"], name="article_status_date_idx"),
            models.Index(fields=["-view_count"], name="article_views_idx"),
        ]
        constraints = [
            models.CheckConstraint(
                condition=~Q(status__in=["scheduled", "published"]) | Q(published_at__isnull=False),
                name="article_public_requires_date",
                violation_error_message="Un article publié ou programmé doit avoir une date de publication.",
            ),
            # Transparence : un contenu payé doit toujours nommer son annonceur.
            models.CheckConstraint(
                condition=Q(is_sponsored=False) | ~Q(sponsor_name=""),
                name="article_sponsored_requires_name",
                violation_error_message="Un article sponsorisé doit indiquer le nom du sponsor.",
            ),
        ]

    def __str__(self):
        return self.title

    def save(self, *args, **kwargs):
        update_fields = kwargs.get("update_fields")
        if update_fields is None:
            if not self.slug:
                self.slug = unique_slug(self, self.title)
            self.reading_time = max(1, math.ceil(len(self.body.split()) / WORDS_PER_MINUTE))
        super().save(*args, **kwargs)

    @property
    def is_public(self):
        return (
            self.status in {self.Status.PUBLISHED, self.Status.SCHEDULED}
            and self.published_at is not None
            and self.published_at <= timezone.now()
        )

    def publish(self, at=None):
        now = timezone.now()
        self.published_at = at or now
        self.status = self.Status.SCHEDULED if self.published_at > now else self.Status.PUBLISHED
        self.save()


class ArticleImage(TimeStampedModel):
    article = models.ForeignKey(Article, on_delete=models.CASCADE, related_name="images")
    image = models.ImageField(upload_to="articles/gallery/%Y/%m/", validators=[validate_image])
    caption = models.CharField("légende", max_length=200, blank=True)
    position = models.PositiveSmallIntegerField("ordre", default=0)

    class Meta:
        verbose_name = "image de galerie"
        verbose_name_plural = "images de galerie"
        ordering = ["position", "id"]


class ArticleReaction(TimeStampedModel):
    class Kind(models.TextChoices):
        LIKE = "like", "J'aime"
        INSIGHTFUL = "insightful", "Instructif"
        INSPIRING = "inspiring", "Inspirant"

    article = models.ForeignKey(Article, on_delete=models.CASCADE, related_name="reactions")
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="article_reactions"
    )
    kind = models.CharField("type", max_length=12, choices=Kind.choices, default=Kind.LIKE)

    class Meta:
        verbose_name = "réaction"
        constraints = [
            models.UniqueConstraint(fields=["article", "user"], name="one_reaction_per_user_article"),
        ]


class SavedArticle(TimeStampedModel):
    article = models.ForeignKey(Article, on_delete=models.CASCADE, related_name="saves")
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="saved_articles"
    )

    class Meta:
        verbose_name = "article sauvegardé"
        verbose_name_plural = "articles sauvegardés"
        constraints = [
            models.UniqueConstraint(fields=["article", "user"], name="one_save_per_user_article"),
        ]
