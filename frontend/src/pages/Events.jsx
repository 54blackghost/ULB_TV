import { useParams } from "react-router-dom";
import { CalendarDays, Globe, MapPin, User } from "lucide-react";
import Seo from "@/components/common/Seo";
import { Badge, ButtonLink, PageHeader } from "@/components/common/ui";
import { EventCard } from "@/components/content/cards";
import { LinkedArticles, SubmissionNotice } from "@/components/content/detail";
import { FilterChips, FilterSelect, PAGE_SIZE, PagedGrid, SearchBox, useUrlFilters } from "@/components/content/listing";
import { DetailState, ShareButton } from "@/components/content/media";
import RichText from "@/components/content/RichText";
import { useChoices, useDetail, useList } from "@/hooks/useApi";
import { formatDateTime } from "@/lib/format";

const PERIODS = [
  { value: "upcoming", label: "À venir" },
  { value: "past", label: "Passés" },
];

export default function Events() {
  const { filters, page, setFilter } = useUrlFilters(["period", "kind", "country"]);
  const { data: choices } = useChoices();
  const period = filters.period ?? "upcoming";
  const events = useList("events", "/events/", { ...filters, period, page, page_size: PAGE_SIZE });

  return (
    <>
      <Seo title="Agenda des événements tech" description="Conférences, hackathons, bootcamps et meetups tech en Afrique." />
      <PageHeader eyebrow="Événements" title="L'agenda de la tech africaine" text="Conférences, hackathons, bootcamps et meetups : ne manquez aucun rendez-vous.">
        <ButtonLink to="/evenements/proposer" variant="light" className="mt-8">
          Proposer un événement
        </ButtonLink>
      </PageHeader>
      <div className="container-page py-10">
        <div className="flex flex-col gap-4 mb-10">
          <FilterChips value={period} options={PERIODS} allLabel={null} onChange={(value) => setFilter("period", value)} />
          <div className="flex flex-wrap gap-3">
            <SearchBox key={filters.search} value={filters.search} onSearch={(value) => setFilter("search", value)} placeholder="Rechercher un événement" />
            <FilterSelect label="Tous les types" value={filters.kind} options={choices?.event_kinds} onChange={(value) => setFilter("kind", value)} />
            <FilterSelect label="Tous les pays" value={filters.country} options={choices?.countries} onChange={(value) => setFilter("country", value)} />
          </div>
        </div>
        <PagedGrid
          query={events}
          page={page}
          className=""
          onPage={(value) => setFilter("page", String(value))}
          render={(event) => <EventCard key={event.id} event={event} />}
        />
      </div>
    </>
  );
}

export function EventDetail() {
  const { slug } = useParams();
  const query = useDetail("events", `/events/${slug}/`);
  return (
    <DetailState query={query} backTo="/evenements" backLabel="Tout l'agenda">
      {(event) => {
        const past = new Date(event.ends_at) < new Date();
        return (
          <>
            <Seo title={event.name} description={event.description.slice(0, 160)} image={event.poster} />
            <SubmissionNotice item={event} />
            <header className="bg-navy text-white">
              <div className="container-page py-12 grid md:grid-cols-[1fr_320px] gap-10 items-center">
                <div>
                  <div className="flex gap-2">
                    <Badge tone="dark">{event.kind_name}</Badge>
                    {past && <Badge tone="dark">Terminé</Badge>}
                  </div>
                  <h1 className="text-4xl md:text-5xl font-bold mt-4">{event.name}</h1>
                  <ul className="mt-6 space-y-2 text-white/80">
                    <li className="flex items-center gap-2">
                      <CalendarDays className="w-5 h-5 text-sky" aria-hidden="true" /> Du {formatDateTime(event.starts_at)} au {formatDateTime(event.ends_at)}
                    </li>
                    <li className="flex items-center gap-2">
                      {event.is_online ? <Globe className="w-5 h-5 text-sky" aria-hidden="true" /> : <MapPin className="w-5 h-5 text-sky" aria-hidden="true" />}
                      {event.is_online ? "En ligne" : [event.venue, event.city, event.country_name].filter(Boolean).join(", ")}
                    </li>
                    <li className="flex items-center gap-2">
                      <User className="w-5 h-5 text-sky" aria-hidden="true" /> Organisé par {event.organizer}
                    </li>
                  </ul>
                  <div className="flex flex-wrap items-center gap-4 mt-8">
                    {event.registration_url && !past && (
                      <ButtonLink to={event.registration_url} variant="light">
                        S'inscrire
                      </ButtonLink>
                    )}
                    <ShareButton title={event.name} className="text-white/80 hover:text-white" />
                  </div>
                </div>
                {event.poster && <img src={event.poster} alt={`Affiche ${event.name}`} className="rounded-2xl w-full" />}
              </div>
            </header>
            <div className="container-page max-w-4xl py-12">
              <RichText>{event.description}</RichText>
              <LinkedArticles title="Notre couverture" articles={event.coverage} />
            </div>
          </>
        );
      }}
    </DetailState>
  );
}
