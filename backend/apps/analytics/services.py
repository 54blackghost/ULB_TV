from django.core.cache import cache
from django.db.models import F
from django.utils import timezone
from rest_framework.throttling import BaseThrottle

from .models import DailyViews

VISIT_WINDOW_SECONDS = 60 * 60


def is_new_visit(request, key):
    """Vrai si ce visiteur n'a pas déjà été compté pour `key` depuis une heure."""
    user = request.user
    # get_ident applique NUM_PROXIES : l'adresse ne peut pas être falsifiée.
    visitor = f"u{user.pk}" if user.is_authenticated else BaseThrottle().get_ident(request)
    return cache.add(f"visit:{key}:{visitor}", 1, VISIT_WINDOW_SECONDS)


def record_view(request, instance):
    """Compte une lecture sur le contenu et dans les statistiques du jour."""
    model = type(instance)
    label = model._meta.model_name
    if not is_new_visit(request, f"{label}:{instance.pk}"):
        return
    model.objects.filter(pk=instance.pk).update(view_count=F("view_count") + 1)
    today, _ = DailyViews.objects.get_or_create(date=timezone.localdate(), content=label)
    DailyViews.objects.filter(pk=today.pk).update(views=F("views") + 1)
