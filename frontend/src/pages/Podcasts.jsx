import { Link, useParams } from "react-router-dom";
import Seo from "@/components/common/Seo";
import { ButtonLink, PageHeader, SectionHeader } from "@/components/common/ui";
import { EpisodeCard, ShowCard } from "@/components/content/cards";
import { PAGE_SIZE, PagedGrid, SearchBox, useUrlFilters } from "@/components/content/listing";
import { AudioPlayer, DetailState, QueryState, ShareButton, useTrackView } from "@/components/content/media";
import RichText from "@/components/content/RichText";
import { useDetail, useList } from "@/hooks/useApi";
import { formatDate, formatDuration } from "@/lib/format";

const PLATFORMS = [
  ["spotify_url", "Spotify"],
  ["apple_podcasts_url", "Apple Podcasts"],
  ["youtube_url", "YouTube"],
];

function PlatformLinks({ item }) {
  const links = PLATFORMS.filter(([field]) => item[field]);
  if (!links.length) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {links.map(([field, label]) => (
        <ButtonLink key={field} to={item[field]} size="sm" variant="outlineLight">
          Écouter sur {label}
        </ButtonLink>
      ))}
    </div>
  );
}

export default function Podcasts() {
  const { filters, page, setFilter } = useUrlFilters([]);
  const shows = useList("shows", "/podcasts/shows/", { page_size: 8 });
  const episodes = useList("episodes", "/podcasts/episodes/", { ...filters, page, page_size: PAGE_SIZE });

  return (
    <>
      <Seo title="Podcasts" description="Les podcasts ULB TV : conversations avec les fondateurs, ingénieurs et créateurs de la tech africaine." />
      <PageHeader
        eyebrow="ULB TV Podcasts"
        title="Les conversations qui font la tech africaine"
        text="Histoires, interviews et débats avec celles et ceux qui construisent l'écosystème."
      />
      <div className="container-page py-12">
        <section className="mb-16">
          <SectionHeader title="Nos émissions" />
          <QueryState query={shows} empty={<p className="text-muted">Les émissions arrivent bientôt.</p>}>
            {(items) => (
              <div className="grid gap-6 grid-cols-2 md:grid-cols-4">
                {items.map((show) => (
                  <ShowCard key={show.id} show={show} />
                ))}
              </div>
            )}
          </QueryState>
        </section>
        <section>
          <div className="flex flex-wrap items-end justify-between gap-4 mb-8">
            <h2 className="text-2xl md:text-3xl font-bold">Derniers épisodes</h2>
            <div className="w-full sm:w-80">
              <SearchBox key={filters.search} value={filters.search} onSearch={(value) => setFilter("search", value)} placeholder="Rechercher un épisode" />
            </div>
          </div>
          <PagedGrid
            query={episodes}
            page={page}
            onPage={(value) => setFilter("page", String(value))}
            className="md:grid-cols-2"
            render={(episode) => <EpisodeCard key={episode.id} episode={episode} />}
          />
        </section>
      </div>
    </>
  );
}

export function PodcastShow() {
  const { slug } = useParams();
  const query = useDetail("shows", `/podcasts/shows/${slug}/`);
  const { page, setFilter } = useUrlFilters([]);
  const episodes = useList("episodes", "/podcasts/episodes/", { show: slug, page, page_size: PAGE_SIZE }, { enabled: query.isSuccess });

  return (
    <DetailState query={query} backTo="/podcasts" backLabel="Tous les podcasts">
      {(show) => (
        <>
          <Seo title={show.title} description={show.description.slice(0, 160)} image={show.cover} />
          <header className="bg-navy text-white">
            <div className="container-page py-12 grid md:grid-cols-[240px_1fr] gap-8 items-center">
              {show.cover ? (
                <img src={show.cover} alt="" className="w-60 aspect-square rounded-3xl object-cover" />
              ) : (
                <div className="w-60 aspect-square rounded-3xl bg-linear-to-br from-brand to-sky" aria-hidden="true" />
              )}
              <div>
                <p className="font-ui text-sm font-semibold uppercase tracking-wider text-sky">Podcast · {show.category.name}</p>
                <h1 className="text-4xl md:text-5xl font-bold mt-3">{show.title}</h1>
                {show.hosts.length > 0 && <p className="text-white/70 mt-3">Animé par {show.hosts.map((host) => host.name).join(", ")}</p>}
                <div className="mt-6">
                  <PlatformLinks item={show} />
                </div>
              </div>
            </div>
          </header>
          <div className="container-page py-12 grid lg:grid-cols-[1fr_2fr] gap-12">
            <div>
              <h2 className="text-xl font-bold mb-4">À propos</h2>
              <RichText>{show.description}</RichText>
            </div>
            <div>
              <h2 className="text-xl font-bold mb-4">Épisodes ({show.episode_count})</h2>
              <PagedGrid
                query={episodes}
                page={page}
                onPage={(value) => setFilter("page", String(value))}
                className=""
                render={(episode) => <EpisodeCard key={episode.id} episode={episode} />}
              />
            </div>
          </div>
        </>
      )}
    </DetailState>
  );
}

export function EpisodeDetail() {
  const { slug } = useParams();
  const query = useDetail("episodes", `/podcasts/episodes/${slug}/`);
  useTrackView(query.data ? `/podcasts/episodes/${slug}/view/` : null);

  return (
    <DetailState query={query} backTo="/podcasts" backLabel="Tous les podcasts">
      {(episode) => (
        <>
          <Seo title={episode.title} description={episode.description.slice(0, 160)} image={episode.cover_url} />
          <header className="bg-navy text-white">
            <div className="container-page max-w-4xl py-12">
              <Link to={`/podcasts/${episode.show.slug}`} className="font-ui text-sm font-semibold text-sky hover:underline">
                {episode.show.title}
              </Link>
              <p className="text-sm text-white/60 mt-1">
                Saison {episode.season} · Épisode {episode.number} · {formatDate(episode.published_at)}
                {episode.duration_seconds > 0 && ` · ${formatDuration(episode.duration_seconds)}`}
              </p>
              <h1 className="text-3xl md:text-5xl font-bold mt-4">{episode.title}</h1>
              <div className="mt-8 rounded-2xl bg-white/10 p-4">
                <AudioPlayer src={episode.audio} title={episode.title} />
              </div>
              <div className="flex flex-wrap items-center gap-4 mt-6">
                <PlatformLinks item={episode} />
                <ShareButton title={episode.title} className="text-white/80 hover:text-white" />
              </div>
            </div>
          </header>
          <div className="container-page max-w-4xl py-12 grid md:grid-cols-[2fr_1fr] gap-12">
            <RichText>{episode.description}</RichText>
            {episode.guests.length > 0 && (
              <aside>
                <h2 className="font-ui text-sm font-bold uppercase tracking-wider text-muted mb-4">Invité{episode.guests.length > 1 ? "s" : ""}</h2>
                <ul className="space-y-4">
                  {episode.guests.map((guest) => (
                    <li key={guest.slug} className="flex items-center gap-3">
                      {guest.avatar ? (
                        <img src={guest.avatar} alt="" className="w-12 h-12 rounded-full object-cover" />
                      ) : (
                        <span className="w-12 h-12 rounded-full bg-navy text-white font-semibold flex items-center justify-center" aria-hidden="true">
                          {guest.name[0]}
                        </span>
                      )}
                      <span>
                        <span className="block font-semibold">{guest.name}</span>
                        <span className="text-sm text-muted">{guest.job_title}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              </aside>
            )}
          </div>
        </>
      )}
    </DetailState>
  );
}
