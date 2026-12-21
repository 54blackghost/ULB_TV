from django.conf import settings
from django.core.exceptions import ValidationError
from PIL import Image, UnidentifiedImageError

ALLOWED_IMAGE_FORMATS = {"JPEG", "PNG", "WEBP"}


def validate_image(file):
    """Contrôle la taille et le format réel (contenu, pas extension) d'une image."""
    # Un fichier déjà stocké a été contrôlé à l'envoi : inutile de le relire.
    if getattr(file, "_committed", False):
        return

    if file.size > settings.MAX_IMAGE_SIZE_MB * 1024 * 1024:
        raise ValidationError(f"L'image dépasse {settings.MAX_IMAGE_SIZE_MB} Mo.")

    file.seek(0)
    try:
        with Image.open(file) as image:
            image_format = image.format
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError) as exc:
        raise ValidationError("Le fichier n'est pas une image valide.") from exc
    finally:
        # Image.open peut fermer le fichier ; Django sait rouvrir un fichier envoyé.
        if file.closed:
            file.open()
        file.seek(0)

    if image_format not in ALLOWED_IMAGE_FORMATS:
        raise ValidationError("Formats acceptés : JPEG, PNG et WebP.")


def _validate_signature(file, max_size_mb, is_allowed, message):
    if getattr(file, "_committed", False):
        return
    if file.size > max_size_mb * 1024 * 1024:
        raise ValidationError(f"Le fichier dépasse {max_size_mb} Mo.")
    file.seek(0)
    header = file.read(16)
    file.seek(0)
    if not is_allowed(header):
        raise ValidationError(message)


def _is_audio(header):
    is_mp3 = header[:3] == b"ID3" or (len(header) > 1 and header[0] == 0xFF and header[1] & 0xE0 == 0xE0)
    return is_mp3 or header[4:8] == b"ftyp" or header[:4] == b"OggS"


def validate_audio(file):
    _validate_signature(
        file, settings.MAX_AUDIO_SIZE_MB, _is_audio, "Formats acceptés : MP3, M4A et OGG."
    )


def validate_document(file):
    _validate_signature(
        file,
        settings.MAX_DOCUMENT_SIZE_MB,
        lambda header: header.startswith((b"%PDF-", b"PK\x03\x04")),
        "Formats acceptés : PDF, ZIP et documents Office récents.",
    )
