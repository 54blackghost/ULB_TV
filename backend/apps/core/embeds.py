"""Reconnaissance des liens vidéo.

Seuls des lecteurs connus sont intégrés dans le site : une adresse quelconque
dans une iframe permettrait d'afficher n'importe quelle page aux visiteurs.
"""

import re
from urllib.parse import parse_qs, urlparse

from django.core.exceptions import ValidationError

YOUTUBE_HOSTS = {"youtube.com", "www.youtube.com", "m.youtube.com", "youtu.be", "www.youtube-nocookie.com"}
VIMEO_HOSTS = {"vimeo.com", "www.vimeo.com", "player.vimeo.com"}
YOUTUBE_ID = re.compile(r"[\w-]{11}")
VIDEO_FILE = re.compile(r"\.(mp4|webm)$", re.IGNORECASE)


def parse_video_url(url):
    """Renvoie (fournisseur, identifiant), ou None si le lien n'est pas pris en charge."""
    parsed = urlparse(url or "")
    if parsed.scheme != "https":
        return None
    parts = [part for part in parsed.path.split("/") if part]

    if parsed.hostname in YOUTUBE_HOSTS:
        if parsed.hostname == "youtu.be":
            candidate = parts[0] if parts else ""
        elif parts[:1] == ["watch"]:
            candidate = parse_qs(parsed.query).get("v", [""])[0]
        elif len(parts) >= 2 and parts[0] in {"embed", "live", "shorts"}:
            candidate = parts[1]
        else:
            candidate = ""
        return ("youtube", candidate) if YOUTUBE_ID.fullmatch(candidate) else None

    if parsed.hostname in VIMEO_HOSTS:
        candidate = next((part for part in parts if part.isdigit()), None)
        return ("vimeo", candidate) if candidate else None

    return ("file", url) if VIDEO_FILE.search(parsed.path) else None


def validate_video_url(url):
    if parse_video_url(url) is None:
        raise ValidationError("Utilisez un lien YouTube, Vimeo, ou un fichier .mp4/.webm en https.")


def player_for(url):
    """Décrit le lecteur à afficher : {"provider": ..., "url": ...}, ou None."""
    match = parse_video_url(url)
    if match is None:
        return None
    provider, identifier = match
    urls = {
        "youtube": f"https://www.youtube-nocookie.com/embed/{identifier}",
        "vimeo": f"https://player.vimeo.com/video/{identifier}",
        "file": identifier,
    }
    return {"provider": provider, "url": urls[provider]}


def default_thumbnail(url):
    match = parse_video_url(url)
    if match and match[0] == "youtube":
        return f"https://i.ytimg.com/vi/{match[1]}/hqdefault.jpg"
    return None
