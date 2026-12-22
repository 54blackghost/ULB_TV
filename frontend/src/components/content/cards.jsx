/* Cartes des différents contenus. Le lien couvre toute la carte (pseudo-élément). */
import { Link } from "react-router-dom";
import { BadgeCheck, CalendarDays, Clock, Eye, Globe, Headphones, MapPin, Play } from "lucide-react";
import { Badge, Cover } from "@/components/common/ui";
import { LABELS, formatCount, formatDate, formatDateTime, formatDuration, formatShortDate } from "@/lib/format";

const CARD = "group relative flex flex-col rounded-2xl bg-white border border-line overflow-hidden hover:border-brand/40 hover:shadow-lg transition";
const TITLE = "font-display font-semibold text-lg leading-snug line-clamp-2 group-hover:text-brand transition-colors";

function CardLink({ to, children }) {
  return (
    <Link to={to} className="after:absolute after:inset-0">
      {children}
    </Link>
  );
}

export function SponsorBadge({ name }) {
  return <Badge tone="warning">Sponsorisé{name ? ` par ${name}` : ""}</Badge>;
}

export function ArticleCard({ article, variant = "default" }) {
  const horizontal = variant === "horizontal";
  return (
    <article className={`${CARD} ${horizontal ? "sm:flex-row" : ""}`}>
      <Cover src={article.cover} alt={article.cover_alt} className={horizontal ? "aspect-video sm:w-56 sm:aspect-auto sm:h-full" : "aspect-video"} />
      <div className="flex flex-col flex-1 p-5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-ui font-bold text-brand uppercase tracking-wide">{article.category.name}</span>
          {article.is_sponsored && <SponsorBadge name={article.sponsor_name} />}
        </div>
        <h3 className={`${TITLE} mt-2`}>
          <CardLink to={`/blog/${article.slug}`}>{article.title}</CardLink>
        </h3>
        {!horizontal && <p className="text-sm text-muted mt-2 line-clamp-2">{article.excerpt}</p>}
        <div className="mt-auto pt-4 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
          <span className="font-medium text-ink">{article.author.name}</span>
          <span className="whitespace-nowrap">{formatDate(article.published_at)}</span>
          <span className="inline-flex items-center gap-1 whitespace-nowrap">
            <Clock className="w-3.5 h-3.5" aria-hidden="true" /> {article.reading_time} min
          </span>
        </div>
      </div>
    </article>
  );
}

export function VideoCard({ video, dark = false }) {
  return (
    <article className={`group relative flex flex-col ${dark ? "" : "rounded-2xl bg-white border border-line overflow-hidden hover:shadow-lg transition"}`}>
      <div className={`relative ${dark ? "rounded-xl overflow-hidden" : ""}`}>
        <Cover src={video.thumbnail_url} alt="" />
        <span className="absolute inset-0 flex items-center justify-center bg-navy/20 group-hover:bg-navy/40 transition">
          <span className="w-12 h-12 rounded-full bg-white/90 flex items-center justify-center">
            <Play className="w-5 h-5 text-navy fill-navy ml-0.5" aria-hidden="true" />
          </span>
        </span>
        {video.duration_seconds > 0 && (
          <span className="absolute bottom-2 right-2 rounded bg-black/75 px-1.5 py-0.5 text-xs font-semibold text-white">
            {formatDuration(video.duration_seconds)}
          </span>
        )}
      </div>
      <div className={dark ? "pt-3" : "p-4"}>
        <p className={`font-ui text-xs font-bold uppercase tracking-wide ${dark ? "text-sky" : "text-brand"}`}>
          {LABELS.videoFormat[video.format]}
        </p>
        <h3 className={`font-display font-semibold leading-snug line-clamp-2 mt-1 ${dark ? "text-white" : "group-hover:text-brand"}`}>
          <CardLink to={`/videos/${video.slug}`}>{video.title}</CardLink>
        </h3>
        <p className={`text-xs mt-2 flex items-center gap-3 ${dark ? "text-white/60" : "text-muted"}`}>
          {video.presenter && <span>{video.presenter.name}</span>}
          <span className="inline-flex items-center gap-1">
            <Eye className="w-3.5 h-3.5" aria-hidden="true" /> {formatCount(video.view_count)}
          </span>
        </p>
      </div>
    </article>
  );
}

export function EpisodeCard({ episode }) {
  return (
    <article className="group relative flex items-center gap-4 p-3 rounded-2xl bg-white border border-line hover:border-brand/40 hover:shadow-lg transition">
      <div className="w-20 h-20 shrink-0 rounded-xl overflow-hidden">
        <Cover src={episode.cover_url} alt="" className="h-full" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="font-ui text-xs font-bold text-brand truncate">
          {episode.show.title} · Ép. {episode.number}
        </p>
        <h3 className="font-display font-semibold leading-snug line-clamp-2 mt-0.5 group-hover:text-brand">
          <CardLink to={`/podcasts/episodes/${episode.slug}`}>{episode.title}</CardLink>
        </h3>
        <p className="text-xs text-muted mt-1 flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <Headphones className="w-3.5 h-3.5" aria-hidden="true" /> {formatDuration(episode.duration_seconds) || "Audio"}
          </span>
          <span>{formatDate(episode.published_at)}</span>
        </p>
      </div>
    </article>
  );
}

export function ShowCard({ show }) {
  return (
    <article className={CARD}>
      <Cover src={show.cover} alt="" className="aspect-square" />
      <div className="p-4">
        <h3 className={TITLE}>
          <CardLink to={`/podcasts/${show.slug}`}>{show.title}</CardLink>
        </h3>
        <p className="text-xs text-muted mt-1">
          {show.episode_count} épisode{show.episode_count > 1 ? "s" : ""}
          {show.hosts.length > 0 && ` · ${show.hosts.map((host) => host.name).join(", ")}`}
        </p>
      </div>
    </article>
  );
}

export function StartupCard({ startup }) {
  return (
    <article className={`${CARD} p-5`}>
      <div className="flex items-start gap-4">
        {startup.logo ? (
          <img src={startup.logo} alt="" loading="lazy" className="w-14 h-14 rounded-xl object-contain bg-mist border border-line" />
        ) : (
          <span className="w-14 h-14 rounded-xl bg-navy text-white font-display font-bold text-xl flex items-center justify-center">
            {startup.name[0]}
          </span>
        )}
        <div className="min-w-0">
          <h3 className="font-display font-semibold text-lg flex items-center gap-1.5 group-hover:text-brand">
            <CardLink to={`/startups/${startup.slug}`}>{startup.name}</CardLink>
            {startup.is_verified && <BadgeCheck className="w-4 h-4 text-brand shrink-0" aria-label="Startup vérifiée" />}
          </h3>
          <p className="text-xs text-muted">
            {startup.city ? `${startup.city}, ` : ""}
            {startup.country_name}
          </p>
        </div>
      </div>
      <p className="text-sm text-muted mt-4 line-clamp-2">{startup.tagline}</p>
      <div className="mt-4">
        <Badge tone="brand">{startup.sector_name}</Badge>
      </div>
    </article>
  );
}

export function EventCard({ event }) {
  const start = new Date(event.starts_at);
  return (
    <article className={`${CARD} sm:flex-row`}>
      <div className="sm:w-28 shrink-0 bg-navy text-white flex sm:flex-col items-center justify-center gap-2 p-4">
        <span className="font-ui text-xs font-bold uppercase tracking-wider text-sky">
          {start.toLocaleDateString("fr-FR", { month: "short" })}
        </span>
        <span className="font-display text-3xl font-bold">{start.getDate()}</span>
      </div>
      <div className="p-5 flex-1">
        <p className="font-ui text-xs font-bold uppercase tracking-wide text-brand">{event.kind_name}</p>
        <h3 className={`${TITLE} mt-1`}>
          <CardLink to={`/evenements/${event.slug}`}>{event.name}</CardLink>
        </h3>
        <p className="text-sm text-muted mt-2 flex flex-wrap gap-x-4 gap-y-1">
          <span className="inline-flex items-center gap-1">
            <CalendarDays className="w-4 h-4" aria-hidden="true" /> {formatDateTime(event.starts_at)}
          </span>
          <span className="inline-flex items-center gap-1">
            {event.is_online ? <Globe className="w-4 h-4" aria-hidden="true" /> : <MapPin className="w-4 h-4" aria-hidden="true" />}
            {event.is_online ? "En ligne" : `${event.city}${event.country_name ? `, ${event.country_name}` : ""}`}
          </span>
        </p>
      </div>
    </article>
  );
}

export function CreatorCard({ creator }) {
  return (
    <article className={`${CARD} p-6 items-center text-center`}>
      {creator.photo ? (
        <img src={creator.photo} alt="" loading="lazy" className="w-24 h-24 rounded-full object-cover" />
      ) : (
        <span className="w-24 h-24 rounded-full bg-linear-to-br from-navy to-brand text-white font-display font-bold text-3xl flex items-center justify-center">
          {creator.name[0]}
        </span>
      )}
      <h3 className="font-display font-semibold text-lg mt-4 group-hover:text-brand">
        <CardLink to={`/createurs/${creator.slug}`}>{creator.name}</CardLink>
      </h3>
      <p className="text-sm text-muted mt-1 line-clamp-2">{creator.headline}</p>
      <p className="text-xs text-muted mt-3">
        {creator.field_name} · {creator.country_name}
      </p>
    </article>
  );
}

export function ResourceCard({ resource }) {
  return (
    <article className={CARD}>
      <Cover src={resource.cover} alt="" />
      <div className="p-5 flex flex-col flex-1">
        <div className="flex flex-wrap gap-2">
          <Badge tone="brand">{LABELS.resourceKind[resource.kind]}</Badge>
          <Badge>{LABELS.level[resource.level]}</Badge>
          {resource.completed && <Badge tone="success">Terminé</Badge>}
        </div>
        <h3 className={`${TITLE} mt-3`}>
          <CardLink to={`/learning/${resource.slug}`}>{resource.title}</CardLink>
        </h3>
        <p className="text-xs text-muted mt-auto pt-3">
          {LABELS.topic[resource.topic]}
          {resource.duration_minutes > 0 && ` · ${resource.duration_minutes} min`}
        </p>
      </div>
    </article>
  );
}

export function LiveCard({ live }) {
  const isLive = live.state === "live";
  return (
    <article className={CARD}>
      <div className="relative">
        <Cover src={live.cover} alt="" />
        <span className="absolute top-3 left-3">
          {isLive ? (
            <Badge tone="live">● EN DIRECT</Badge>
          ) : live.state === "ended" ? (
            <Badge tone="dark" className="bg-black/60">
              {live.has_replay ? "Rediffusion" : "Terminé"}
            </Badge>
          ) : (
            <Badge tone="dark" className="bg-black/60">
              {formatShortDate(live.starts_at)}
            </Badge>
          )}
        </span>
      </div>
      <div className="p-5">
        <h3 className={TITLE}>
          <CardLink to={`/live/${live.slug}`}>{live.title}</CardLink>
        </h3>
        <p className="text-xs text-muted mt-2">
          {formatDateTime(live.starts_at)}
          {live.presenter && ` · ${live.presenter.name}`}
        </p>
      </div>
    </article>
  );
}
