import { useParams } from "react-router-dom";
import { BadgeCheck } from "lucide-react";
import Seo from "@/components/common/Seo";
import { Badge, ButtonLink, PageHeader } from "@/components/common/ui";
import { StartupCard } from "@/components/content/cards";
import { ExternalLinks, InfoList, LinkedArticles, SubmissionNotice } from "@/components/content/detail";
import { FilterSelect, PAGE_SIZE, PagedGrid, SearchBox, useUrlFilters } from "@/components/content/listing";
import { DetailState, ShareButton } from "@/components/content/media";
import RichText from "@/components/content/RichText";
import { useChoices, useDetail, useList } from "@/hooks/useApi";

export default function Startups() {
  const { filters, page, setFilter } = useUrlFilters(["sector", "country"]);
  const { data: choices } = useChoices();
  const startups = useList("startups", "/startups/", { ...filters, page, page_size: PAGE_SIZE });

  return (
    <>
      <Seo title="Startups africaines" description="L'annuaire des startups africaines suivies par ULB TV : fintech, agritech, IA, santé et plus." />
      <PageHeader eyebrow="Startups" title="Les startups qui construisent l'Afrique de demain" text="Fondateurs, ingénieurs et innovateurs : découvrez les jeunes pousses du continent.">
        <ButtonLink to="/startups/proposer" variant="light" className="mt-8">
          Proposer ma startup
        </ButtonLink>
      </PageHeader>
      <div className="container-page py-10">
        <div className="flex flex-wrap gap-3 mb-10">
          <SearchBox key={filters.search} value={filters.search} onSearch={(value) => setFilter("search", value)} placeholder="Rechercher une startup" />
          <FilterSelect label="Tous les secteurs" value={filters.sector} options={choices?.startup_sectors} onChange={(value) => setFilter("sector", value)} />
          <FilterSelect label="Tous les pays" value={filters.country} options={choices?.countries} onChange={(value) => setFilter("country", value)} />
        </div>
        <PagedGrid
          query={startups}
          page={page}
          onPage={(value) => setFilter("page", String(value))}
          render={(startup) => <StartupCard key={startup.id} startup={startup} />}
        />
      </div>
    </>
  );
}

export function StartupDetail() {
  const { slug } = useParams();
  const query = useDetail("startups", `/startups/${slug}/`);
  return (
    <DetailState query={query} backTo="/startups" backLabel="Toutes les startups">
      {(startup) => (
        <>
          <Seo title={startup.name} description={startup.tagline} image={startup.cover || startup.logo} />
          <SubmissionNotice item={startup} />
          <header className="bg-navy text-white">
            {startup.cover && <img src={startup.cover} alt="" className="w-full h-56 md:h-72 object-cover opacity-60" />}
            <div className="container-page py-10 flex flex-wrap items-center gap-6">
              {startup.logo ? (
                <img src={startup.logo} alt={`Logo ${startup.name}`} className="w-24 h-24 rounded-2xl bg-white object-contain p-2" />
              ) : (
                <span className="w-24 h-24 rounded-2xl bg-brand font-display font-bold text-4xl flex items-center justify-center" aria-hidden="true">
                  {startup.name[0]}
                </span>
              )}
              <div className="flex-1 min-w-0">
                <h1 className="text-4xl font-bold flex items-center gap-2">
                  {startup.name}
                  {startup.is_verified && <BadgeCheck className="w-7 h-7 text-sky" aria-label="Startup vérifiée par ULB TV" />}
                </h1>
                <p className="text-lg text-white/75 mt-2">{startup.tagline}</p>
                <div className="flex flex-wrap gap-2 mt-4">
                  <Badge tone="dark">{startup.sector_name}</Badge>
                  <Badge tone="dark">
                    {startup.city ? `${startup.city}, ` : ""}
                    {startup.country_name}
                  </Badge>
                </div>
              </div>
              <ShareButton title={startup.name} className="text-white/80 hover:text-white" />
            </div>
          </header>
          <div className="container-page py-12 grid lg:grid-cols-[2fr_1fr] gap-12">
            <div>
              <h2 className="text-xl font-bold mb-4">Présentation</h2>
              <RichText>{startup.description}</RichText>
              {startup.product && (
                <>
                  <h2 className="text-xl font-bold mt-10 mb-4">Produit ou service</h2>
                  <RichText>{startup.product}</RichText>
                </>
              )}
              <LinkedArticles title="Dans le magazine" articles={startup.articles} />
            </div>
            <aside className="rounded-2xl bg-white border border-line p-6 space-y-8 self-start">
              <InfoList
                items={[
                  ["Fondateurs", startup.founders],
                  ["Création", startup.founded_year],
                  ["Contact", startup.contact_email && <a href={`mailto:${startup.contact_email}`} className="text-brand">{startup.contact_email}</a>],
                  ["Téléphone", startup.contact_phone],
                ]}
              />
              <ExternalLinks
                links={[
                  ["Site web", startup.website],
                  ["LinkedIn", startup.linkedin],
                  ["X", startup.x_url],
                  ["Facebook", startup.facebook],
                ]}
              />
            </aside>
          </div>
        </>
      )}
    </DetailState>
  );
}
