from django.core.management.base import BaseCommand

from apps.newsletter.services import send_pending


class Command(BaseCommand):
    help = "Envoie les emails des campagnes en cours. À planifier (cron Render), par exemple toutes les 5 minutes."

    def add_arguments(self, parser):
        parser.add_argument("--batch-size", type=int, default=200)

    def handle(self, *args, batch_size, **options):
        total = 0
        while sent := send_pending(batch_size):
            total += sent
        self.stdout.write(f"{total} email(s) envoyé(s).")
