import { useParams } from "react-router-dom";
import Seo from "@/components/common/Seo";
import { Badge, ButtonLink, PageHeader } from "@/components/common/ui";
import { CreatorCard } from "@/components/content/cards";
import { ExternalLinks, SubmissionNotice } from "@/components/content/detail";
import { FilterSelect, PAGE_SIZE, PagedGrid, SearchBox, useUrlFilters } from "@/components/content/listing";
import { DetailState, ShareButton } from "@/components/content/media";
import RichText from "@/components/content/RichText";
import { useChoices, useDetail, useList } from "@/hooks/useApi";

export default function Creators() {
  const { filters, page, setFilter } = useUrlFilters(["field", "country"]);
  const { data: choices } = useChoices();
  const creators = useList("creators", "/creators/", { ...filters, page, page_size: PAGE_SIZE });

  return (
    <>
      <Seo title="Créateurs" description="Designers, développeurs, vidéastes et formateurs africains mis en avant par ULB TV." />
      <PageHeader eyebrow="Créateurs" title="Les talents numériques du continent" text="Designers, développeurs, vidéastes, formateurs : ULB TV les aide à gagner en visibilité.">
        <ButtonLink to="/createurs/proposer" variant="light" className="mt-8">
          Créer mon profil
        </ButtonLink>
      </PageHeader>
      <div className="container-page py-10">
        <div className="flex flex-wrap gap-3 mb-10">
          <SearchBox key={filters.search} value={filters.search} onSearch={(value) => setFilter("search", value)} placeholder="Rechercher un créateur" />
          <FilterSelect label="Tous les domaines" value={filters.field} options={choices?.creator_fields} onChange={(value) => setFilter("field", value)} />
          <FilterSelect label="Tous les pays" value={filters.country} options={choices?.countries} onChange={(value) => setFilter("country", value)} />
        </div>
        <PagedGrid
          query={creators}
          page={page}
          className="sm:grid-cols-2 lg:grid-cols-4"
          onPage={(value) => setFilter("page", String(value))}
          render={(creator) => <CreatorCard key={creator.id} creator={creator} />}
        />
      </div>
    </>
  );
}

export function CreatorDetail() {
  const { slug } = useParams();
  const query = useDetail("creators", `/creators/${slug}/`);
  return (
    <DetailState query={query} backTo="/createurs" backLabel="Tous les créateurs">
      {(creator) => (
        <>
          <Seo title={creator.name} description={creator.headline} image={creator.photo} type="profile" />
          <SubmissionNotice item={creator} />
          <header className="bg-navy text-white">
            <div className="container-page py-12 flex flex-wrap items-center gap-8">
              {creator.photo ? (
                <img src={creator.photo} alt="" className="w-36 h-36 rounded-full object-cover border-4 border-white/10" />
              ) : (
                <span className="w-36 h-36 rounded-full bg-brand font-display font-bold text-5xl flex items-center justify-center" aria-hidden="true">
                  {creator.name[0]}
                </span>
              )}
              <div className="flex-1 min-w-0">
                <p className="font-ui text-sm font-semibold uppercase tracking-wider text-sky">
                  {creator.field_name} · {creator.country_name}
                </p>
                <h1 className="text-4xl md:text-5xl font-bold mt-2">{creator.name}</h1>
                <p className="text-lg text-white/75 mt-2">{creator.headline}</p>
              </div>
              <ShareButton title={creator.name} className="text-white/80 hover:text-white" />
            </div>
          </header>
          <div className="container-page py-12 grid lg:grid-cols-[2fr_1fr] gap-12">
            <div>
              <h2 className="text-xl font-bold mb-4">Biographie</h2>
              <RichText>{creator.bio}</RichText>
              {creator.achievements && (
                <>
                  <h2 className="text-xl font-bold mt-10 mb-4">Réalisations</h2>
                  <RichText>{creator.achievements}</RichText>
                </>
              )}
              {creator.projects.length > 0 && (
                <section className="mt-12">
                  <h2 className="text-xl font-bold mb-6">Projets</h2>
                  <div className="grid sm:grid-cols-2 gap-6">
                    {creator.projects.map((project) => (
                      <article key={project.id} className="rounded-2xl bg-white border border-line overflow-hidden">
                        {project.image && <img src={project.image} alt="" loading="lazy" className="w-full aspect-video object-cover" />}
                        <div className="p-5">
                          <h3 className="font-semibold text-lg">{project.title}</h3>
                          <p className="text-sm text-muted mt-2">{project.description}</p>
                          {project.url && (
                            <a href={project.url} target="_blank" rel="noopener noreferrer" className="inline-block mt-3 text-sm font-semibold text-brand hover:underline">
                              Voir le projet
                            </a>
                          )}
                        </div>
                      </article>
                    ))}
                  </div>
                </section>
              )}
            </div>
            <aside className="rounded-2xl bg-white border border-line p-6 space-y-8 self-start">
              {creator.skills.length > 0 && (
                <div>
                  <h2 className="font-ui text-xs font-bold uppercase tracking-wider text-muted mb-3">Compétences</h2>
                  <div className="flex flex-wrap gap-2">
                    {creator.skills.map((skill) => (
                      <Badge key={skill} tone="brand">
                        {skill}
                      </Badge>
                    ))}
                  </div>
                </div>
              )}
              <ExternalLinks
                links={[
                  ["Portfolio", creator.portfolio_url],
                  ["Site web", creator.website],
                  ["LinkedIn", creator.linkedin],
                  ["GitHub", creator.github],
                  ["X", creator.x_url],
                  ["YouTube", creator.youtube],
                ]}
              />
            </aside>
          </div>
        </>
      )}
    </DetailState>
  );
}
