from rest_framework.exceptions import ValidationError
from rest_framework.views import exception_handler


def api_exception_handler(exc, context):
    """Donne à toutes les erreurs de l'API la même forme.

    {"error": {"code": str, "message": str, "fields": {champ: [messages]}}}
    """
    response = exception_handler(exc, context)
    if response is None:
        return None

    data = response.data
    if isinstance(exc, ValidationError):
        fields = data if isinstance(data, dict) else {"non_field_errors": data}
        error = {"code": "invalid", "message": "Certaines données sont invalides.", "fields": fields}
    else:
        detail = data.get("detail", "") if isinstance(data, dict) else data
        error = {
            "code": getattr(detail, "code", None) or getattr(exc, "default_code", "error"),
            "message": str(detail),
            "fields": {},
        }
    response.data = {"error": error}
    return response
