import { Link, useParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Eye } from "lucide-react";
import Seo from "@/components/common/Seo";
import { PageHeader } from "@/components/common/ui";
import { SponsorBadge, VideoCard } from "@/components/content/cards";
import { FilterChips, FilterSelect, PAGE_SIZE, PagedGrid, SearchBox, useUrlFilters } from "@/components/content/listing";
import { AdSlot, DetailState, ShareButton, VideoPlayer, useTrackView } from "@/components/content/media";
import RichText from "@/components/content/RichText";
import { useChoices, useDetail, useList } from "@/hooks/useApi";
import { api } from "@/lib/api";
import { LABELS, formatCount, formatDate, formatDuration } from "@/lib/format";

export default function Videos() {
  const { filters, page, setFilter } = useUrlFilters(["format", "category", "tag"]);
  const { data: choices } = useChoices();
  const categories = useList("categories", "/categories/", { page_size: 50 });
  const videos = useList("videos", "/videos/", { ...filters, page, page_size: PAGE_SIZE });

  return (
    <>
      <Seo title="Vidéos" description="Interviews, reportages, documentaires et émissions sur la tech africaine." />
      <PageHeader
        eyebrow="ULB TV Vidéos"
        title="Interviews, reportages et documentaires"
        text="Les visages et les histoires de l'innovation africaine, en images."
      />
      <div className="container-page py-10">
        <div className="flex flex-col gap-4 mb-10">
          <div className="flex flex-wrap gap-3">
            <SearchBox key={filters.search} value={filters.search} onSearch={(value) => setFilter("search", value)} placeholder="Rechercher une vidéo" />
            <FilterSelect
              label="Toutes les rubriques"
              value={filters.category}
              onChange={(value) => setFilter("category", value)}
              options={(categories.data?.results ?? []).map((item) => ({ value: item.slug, label: item.name }))}
            />
          </div>
          <FilterChips value={filters.format} onChange={(value) => setFilter("format", value)} options={choices?.video_formats ?? []} allLabel="Tous les formats" />
        </div>
        <PagedGrid
          query={videos}
          page={page}
          onPage={(value) => setFilter("page", String(value))}
          className="sm:grid-cols-2 lg:grid-cols-3"
          render={(video) => <VideoCard key={video.id} video={video} />}
        />
      </div>
    </>
  );
}

export function VideoDetail() {
  const { slug } = useParams();
  const query = useDetail("videos", `/videos/${slug}/`);
  const related = useQuery({
    queryKey: ["videos", "related", slug],
    queryFn: async () => (await api.get(`/videos/${slug}/related/`)).data,
    enabled: query.isSuccess,
  });
  useTrackView(query.data ? `/videos/${slug}/view/` : null);

  return (
    <DetailState query={query} backTo="/videos" backLabel="Toutes les vidéos">
      {(video) => (
        <>
          <Seo title={video.title} description={video.description.slice(0, 160)} image={video.thumbnail_url} type="video.other" />
          <section className="bg-navy text-white">
            <div className="container-page max-w-5xl py-8 md:py-12">
              <VideoPlayer player={video.player} title={video.title} />
              <div className="mt-6 flex flex-wrap items-start gap-4">
                <div className="flex-1 min-w-0">
                  <p className="font-ui text-xs font-bold uppercase tracking-wider text-sky">
                    {LABELS.videoFormat[video.format]}
                    {video.category && ` · ${video.category.name}`}
                  </p>
                  <h1 className="text-3xl md:text-4xl font-bold mt-2">{video.title}</h1>
                  <p className="text-sm text-white/60 mt-3 flex flex-wrap gap-4">
                    {video.presenter && <span>Présenté par {video.presenter.name}</span>}
                    <span>{formatDate(video.published_at)}</span>
                    {video.duration_seconds > 0 && <span>{formatDuration(video.duration_seconds)}</span>}
                    <span className="inline-flex items-center gap-1">
                      <Eye className="w-4 h-4" aria-hidden="true" /> {formatCount(video.view_count)} vues
                    </span>
                  </p>
                </div>
                <ShareButton title={video.title} className="text-white/80 hover:text-white" />
              </div>
              {video.is_sponsored && (
                <div className="mt-4">
                  <SponsorBadge name={video.sponsor_name} />
                </div>
              )}
            </div>
          </section>
          <div className="container-page max-w-5xl py-10 grid lg:grid-cols-[1fr_300px] gap-10">
            <div>
              <RichText>{video.description}</RichText>
              {video.tags.length > 0 && (
                <ul className="flex flex-wrap gap-2 mt-8">
                  {video.tags.map((tag) => (
                    <li key={tag.slug}>
                      <Link to={`/videos?tag=${tag.slug}`} className="rounded-full bg-white border border-line px-3 py-1 text-sm hover:border-brand">
                        #{tag.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <AdSlot placement="video_page" />
          </div>
          {related.data?.length > 0 && (
            <section className="container-page pb-16">
              <h2 className="text-2xl font-bold mb-6">À voir aussi</h2>
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
                {related.data.map((item) => (
                  <VideoCard key={item.id} video={item} />
                ))}
              </div>
            </section>
          )}
        </>
      )}
    </DetailState>
  );
}
