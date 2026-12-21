from django.db.models import Count, Q


def related_ids(queryset, item, limit=4):
    """Contenus proches de `item` : même catégorie ou tags communs, les plus proches d'abord.

    Les identifiants sont calculés à part : joindre les tags dans la requête
    d'affichage multiplierait les lignes.
    """
    tag_ids = list(item.tags.values_list("pk", flat=True))
    queryset = queryset.exclude(pk=item.pk)
    if not tag_ids:  # un filtre sur une liste vide annulerait toute la requête
        ordered = queryset.filter(category=item.category_id).order_by("-published_at")
    else:
        ordered = (
            queryset.filter(Q(category=item.category_id) | Q(tags__in=tag_ids))
            .annotate(common_tags=Count("tags", filter=Q(tags__in=tag_ids), distinct=True))
            .order_by("-common_tags", "-published_at")
        )
    return list(ordered.values_list("pk", flat=True)[:limit])
