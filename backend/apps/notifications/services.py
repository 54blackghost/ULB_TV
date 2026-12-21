from .models import Notification


def notify(user, kind, message, url=""):
    return Notification.objects.create(user=user, kind=kind, message=message[:600], url=url)
