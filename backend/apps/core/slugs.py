from django.utils.text import slugify


def unique_slug(instance, source, field="slug"):
    """Renvoie un slug libre pour `instance`, en ajoutant -2, -3... si besoin."""
    model = type(instance)
    max_length = model._meta.get_field(field).max_length
    base = slugify(source)[:max_length].strip("-") or "contenu"
    others = model._default_manager.exclude(pk=instance.pk)

    slug, number = base, 2
    while others.filter(**{field: slug}).exists():
        suffix = f"-{number}"
        slug = base[: max_length - len(suffix)] + suffix
        number += 1
    return slug
