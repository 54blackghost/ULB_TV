import logging

from django.conf import settings
from django.core import signing
from django.core.mail import EmailMessage
from django.db import transaction
from django.db.models import Exists, OuterRef
from django.utils import timezone

from .models import Campaign, Delivery, Subscriber

logger = logging.getLogger(__name__)
SALT = "newsletter"
CONFIRM_MAX_AGE = 7 * 24 * 3600


def make_token(subscriber, purpose):
    return signing.dumps({"id": subscriber.pk, "p": purpose}, salt=SALT)


def read_token(token, purpose):
    """Renvoie l'abonné désigné par le jeton, ou None s'il est invalide ou expiré."""
    max_age = CONFIRM_MAX_AGE if purpose == "confirm" else None
    try:
        data = signing.loads(token, salt=SALT, max_age=max_age)
    except signing.BadSignature:
        return None
    if data.get("p") != purpose:
        return None
    return Subscriber.objects.filter(pk=data.get("id")).first()


def unsubscribe_link(subscriber):
    return f"{settings.FRONTEND_URL}/newsletter/desabonnement?token={make_token(subscriber, 'unsubscribe')}"


def send_confirmation(subscriber):
    link = f"{settings.FRONTEND_URL}/newsletter/confirmation?token={make_token(subscriber, 'confirm')}"
    EmailMessage(
        "Confirmez votre inscription à la newsletter ULB TV",
        "Bonjour,\n\nPour recevoir la newsletter d'ULB TV, confirmez votre adresse :\n"
        f"{link}\n\nCe lien est valable 7 jours. Si vous n'êtes pas à l'origine de cette demande, "
        "ignorez ce message.\n\nL'équipe ULB TV",
        to=[subscriber.email],
    ).send()


def queue_campaign(campaign):
    """Prépare un envoi à chaque abonné confirmé. L'envoi lui-même est fait par send_newsletter."""
    with transaction.atomic():
        campaign.status = Campaign.Status.SENDING
        campaign.save(update_fields=["status", "updated_at"])
        subscribers = Subscriber.objects.filter(status=Subscriber.Status.CONFIRMED)
        Delivery.objects.bulk_create(
            (Delivery(campaign=campaign, subscriber=s) for s in subscribers), ignore_conflicts=True
        )


def send_pending(batch_size=200):
    """Envoie les emails en attente ; renvoie le nombre d'emails envoyés."""
    sent = 0
    deliveries = (
        Delivery.objects.filter(sent_at=None, error="", campaign__status=Campaign.Status.SENDING)
        .select_related("campaign", "subscriber")[:batch_size]
    )
    for delivery in deliveries:
        subscriber, campaign = delivery.subscriber, delivery.campaign
        if subscriber.status != Subscriber.Status.CONFIRMED:
            delivery.error = "désabonné avant l'envoi"
            delivery.save(update_fields=["error", "updated_at"])
            continue
        link = unsubscribe_link(subscriber)
        message = EmailMessage(
            campaign.subject,
            f"{campaign.body}\n\n—\nPour ne plus recevoir la newsletter : {link}",
            to=[subscriber.email],
            headers={"List-Unsubscribe": f"<{link}>"},
        )
        try:
            message.send()
        except Exception as exc:  # un échec ne doit pas bloquer les autres envois
            logger.exception("Échec d'envoi de la campagne %s à l'abonné %s", campaign.pk, subscriber.pk)
            delivery.error = str(exc)[:300]
            delivery.save(update_fields=["error", "updated_at"])
            continue
        delivery.sent_at = timezone.now()
        delivery.save(update_fields=["sent_at", "updated_at"])
        sent += 1

    waiting = Delivery.objects.filter(campaign=OuterRef("pk"), sent_at=None, error="")
    finished = Campaign.objects.filter(status=Campaign.Status.SENDING).exclude(Exists(waiting))
    finished.update(status=Campaign.Status.SENT, sent_at=timezone.now())
    return sent
