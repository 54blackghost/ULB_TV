from rest_framework.permissions import SAFE_METHODS, BasePermission


def has_capability(user, capability):
    return bool(user and user.is_authenticated and user.has_capability(capability))


def capability_required(capability):
    """Permission réservant toute la vue aux rôles qui possèdent `capability`."""

    class HasCapability(BasePermission):
        def has_permission(self, request, view):
            return has_capability(request.user, capability)

    return HasCapability


def read_only_or_capability(capability):
    """Lecture publique, écriture réservée aux rôles qui possèdent `capability`."""

    class ReadOnlyOrCapability(BasePermission):
        def has_permission(self, request, view):
            return request.method in SAFE_METHODS or has_capability(request.user, capability)

    return ReadOnlyOrCapability
