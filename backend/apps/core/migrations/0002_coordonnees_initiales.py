from django.db import migrations


def create_settings(apps, schema_editor):
    # Coordonnées déjà affichées par l'ancienne page Contact du site.
    apps.get_model("core", "SiteSettings").objects.get_or_create(
        pk=1,
        defaults={
            "contact_email": "ulbgroup8@gmail.com",
            "contact_phone": "+237 678 994 026",
            "whatsapp_url": "https://wa.me/237678994026",
        },
    )


class Migration(migrations.Migration):
    dependencies = [("core", "0001_initial")]

    operations = [migrations.RunPython(create_settings, migrations.RunPython.noop)]
