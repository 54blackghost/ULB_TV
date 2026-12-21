from django.db import migrations

CATEGORIES = [
    ("Actualités Tech", "actualites-tech"),
    ("Intelligence artificielle", "intelligence-artificielle"),
    ("Startups", "startups"),
    ("Innovation", "innovation"),
    ("Cybersécurité", "cybersecurite"),
    ("Développement logiciel", "developpement-logiciel"),
    ("Entrepreneuriat", "entrepreneuriat"),
    ("Économie numérique", "economie-numerique"),
    ("Carrière et opportunités", "carriere-et-opportunites"),
]


def create_categories(apps, schema_editor):
    Category = apps.get_model("categories", "Category")
    for position, (name, slug) in enumerate(CATEGORIES, start=1):
        Category.objects.get_or_create(slug=slug, defaults={"name": name, "position": position})


class Migration(migrations.Migration):
    dependencies = [("categories", "0001_initial")]

    # Au retour arrière, rien n'est supprimé : des articles peuvent y être rattachés.
    operations = [migrations.RunPython(create_categories, migrations.RunPython.noop)]
