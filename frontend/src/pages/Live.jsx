import { useParams } from "react-router-dom";
import { CalendarClock } from "lucide-react";
import Seo from "@/components/common/Seo";
import { Badge, PageHeader, SectionHeader } from "@/components/common/ui";
import { LiveCard } from "@/components/content/cards";
import { DetailState, QueryState, ShareButton, VideoPlayer, useTrackView } from "@/components/content/media";
import RichText from "@/components/content/RichText";
import { useDetail, useList } from "@/hooks/useApi";
import { formatDateTime } from "@/lib/format";

function LiveGrid({ query, empty }) {
  return (
    <QueryState query={query} empty={<p className="text-muted">{empty}</p>}>
      {(items) => (
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {items.map((live) => (
            <LiveCard key={live.id} live={live} />
          ))}
        </div>
      )}
    </QueryState>
  );
}

export default function Lives() {
  // Le direct se rafraîchit régulièrement pour repérer le début d'une émission.
  const now = useList("lives", "/lives/", { state: "live" }, { refetchInterval: 60 * 1000 });
  const upcoming = useList("lives", "/lives/", { state: "scheduled", page_size: 9 });
  const replays = useList("lives", "/lives/", { state: "ended", ordering: "-starts_at", page_size: 9 });
  const current = now.data?.results?.[0];

  return (
    <>
      <Seo title="ULB TV Live" description="Émissions en direct, programme et rediffusions de ULB TV." />
      <PageHeader eyebrow="ULB TV Live" title="En direct de l'écosystème tech africain" text="Débats, interviews et couvertures d'événements en direct, puis en rediffusion." />
      <div className="container-page py-12 space-y-16">
        {current && (
          <section aria-labelledby="live-now">
            <h2 id="live-now" className="sr-only">
              En direct maintenant
            </h2>
            <div className="grid lg:grid-cols-[2fr_1fr] gap-8 items-start">
              <VideoPlayer player={current.player} title={current.title} />
              <div>
                <Badge tone="live">● EN DIRECT</Badge>
                <h3 className="text-2xl font-bold mt-3">{current.title}</h3>
                {current.presenter && <p className="text-muted mt-2">Avec {current.presenter.name}</p>}
              </div>
            </div>
          </section>
        )}
        <section>
          <SectionHeader title="Programme" text="Les prochains directs." />
          <LiveGrid query={upcoming} empty="Aucun direct programmé pour le moment. Abonnez-vous à la newsletter pour être prévenu." />
        </section>
        <section>
          <SectionHeader title="Rediffusions" />
          <LiveGrid query={replays} empty="Les rediffusions apparaîtront ici après les premiers directs." />
        </section>
      </div>
    </>
  );
}

export function LiveDetail() {
  const { slug } = useParams();
  const query = useDetail("lives", `/lives/${slug}/`, {
    refetchInterval: (current) => (current.state.data?.state === "scheduled" ? 60 * 1000 : false),
  });
  useTrackView(query.data ? `/lives/${slug}/view/` : null);

  return (
    <DetailState query={query} backTo="/live" backLabel="Tous les directs">
      {(live) => (
        <>
          <Seo title={live.title} description={live.description.slice(0, 160)} image={live.cover} />
          <section className="bg-navy text-white">
            <div className="container-page max-w-5xl py-8 md:py-12">
              {live.state === "scheduled" || live.state === "cancelled" || !live.player ? (
                <div className="aspect-video rounded-2xl bg-navy-soft flex flex-col items-center justify-center text-center p-6">
                  <CalendarClock className="w-10 h-10 text-sky" aria-hidden="true" />
                  <p className="text-xl font-semibold mt-4">
                    {live.state === "cancelled"
                      ? "Ce direct a été annulé."
                      : live.state === "ended"
                        ? "Ce direct est terminé ; la rediffusion n'est pas encore disponible."
                        : `Début le ${formatDateTime(live.starts_at)}`}
                  </p>
                  {live.state === "scheduled" && <p className="text-white/60 mt-2">Le lecteur apparaîtra ici au lancement du direct.</p>}
                </div>
              ) : (
                <VideoPlayer player={live.player} title={live.title} />
              )}
              <div className="mt-6 flex flex-wrap items-start gap-4">
                <div className="flex-1">
                  {live.state === "live" && <Badge tone="live">● EN DIRECT</Badge>}
                  {live.state === "ended" && live.has_replay && <Badge tone="dark">Rediffusion</Badge>}
                  <h1 className="text-3xl md:text-4xl font-bold mt-3">{live.title}</h1>
                  <p className="text-sm text-white/60 mt-2">
                    {formatDateTime(live.starts_at)}
                    {live.presenter && ` · Présenté par ${live.presenter.name}`}
                  </p>
                </div>
                <ShareButton title={live.title} className="text-white/80 hover:text-white" />
              </div>
            </div>
          </section>
          <div className="container-page max-w-5xl py-10">
            <RichText>{live.description}</RichText>
          </div>
        </>
      )}
    </DetailState>
  );
}
