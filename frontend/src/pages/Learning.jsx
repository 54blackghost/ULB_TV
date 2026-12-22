import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Circle, Download } from "lucide-react";
import { toast } from "react-hot-toast";
import Seo from "@/components/common/Seo";
import { Badge, Button, ButtonLink, Cover, PageHeader, SectionHeader } from "@/components/common/ui";
import { ResourceCard } from "@/components/content/cards";
import { FilterChips, FilterSelect, PAGE_SIZE, PagedGrid, SearchBox, useUrlFilters } from "@/components/content/listing";
import { DetailState, QueryState, VideoPlayer, useTrackView } from "@/components/content/media";
import RichText from "@/components/content/RichText";
import { useAuth } from "@/context/AuthContext";
import { useChoices, useDetail, useList } from "@/hooks/useApi";
import { api, getErrorMessage } from "@/lib/api";
import { LABELS } from "@/lib/format";

function PathCard({ path }) {
  const { completed, total } = path.progress;
  return (
    <article className="group relative rounded-2xl bg-navy text-white overflow-hidden flex flex-col">
      <Cover src={path.cover} alt="" className="aspect-[2/1] opacity-80" />
      <div className="p-5 flex flex-col flex-1">
        <p className="font-ui text-xs font-bold uppercase tracking-wider text-sky">
          Parcours · {LABELS.level[path.level]}
        </p>
        <h3 className="font-display font-semibold text-lg mt-2 group-hover:text-sky">
          <Link to={`/learning/parcours/${path.slug}`} className="after:absolute after:inset-0">
            {path.title}
          </Link>
        </h3>
        <p className="text-sm text-white/60 mt-auto pt-3">
          {total} étape{total > 1 ? "s" : ""}
          {completed > 0 && ` · ${completed} terminée${completed > 1 ? "s" : ""}`}
        </p>
      </div>
    </article>
  );
}

export default function Learning() {
  const { filters, page, setFilter } = useUrlFilters(["kind", "topic", "level"]);
  const { data: choices } = useChoices();
  const paths = useList("paths", "/learning/paths/", { page_size: 6 });
  const resources = useList("resources", "/learning/resources/", { ...filters, page, page_size: PAGE_SIZE });

  return (
    <>
      <Seo title="Learning" description="Tutoriels, guides et parcours pour apprendre le numérique avec ULB TV." />
      <PageHeader eyebrow="ULB TV Learning" title="Apprendre le numérique, pas à pas" text="Programmation, intelligence artificielle, cybersécurité, entrepreneuriat : des ressources gratuites pour progresser." />
      <div className="container-page py-12">
        <QueryState query={paths} empty={null} skeleton={null}>
          {(items) => (
            <section className="mb-16">
              <SectionHeader title="Parcours" text="Une suite de ressources pour atteindre un objectif." />
              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {items.map((path) => (
                  <PathCard key={path.id} path={path} />
                ))}
              </div>
            </section>
          )}
        </QueryState>
        <section>
          <h2 className="text-2xl md:text-3xl font-bold mb-6">Toutes les ressources</h2>
          <div className="flex flex-col gap-4 mb-10">
            <div className="flex flex-wrap gap-3">
              <SearchBox key={filters.search} value={filters.search} onSearch={(value) => setFilter("search", value)} placeholder="Rechercher une ressource" />
              <FilterSelect label="Tous les thèmes" value={filters.topic} options={choices?.learning_topics} onChange={(value) => setFilter("topic", value)} />
              <FilterSelect label="Tous les niveaux" value={filters.level} options={choices?.learning_levels} onChange={(value) => setFilter("level", value)} />
            </div>
            <FilterChips value={filters.kind} options={choices?.resource_kinds ?? []} allLabel="Tous les formats" onChange={(value) => setFilter("kind", value)} />
          </div>
          <PagedGrid
            query={resources}
            page={page}
            onPage={(value) => setFilter("page", String(value))}
            render={(resource) => <ResourceCard key={resource.id} resource={resource} />}
          />
        </section>
      </div>
    </>
  );
}

function CompleteButton({ resource }) {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const path = `/learning/resources/${resource.slug}/`;
  const toggle = useMutation({
    mutationFn: () => (resource.completed ? api.delete(`${path}complete/`) : api.put(`${path}complete/`)),
    onSuccess: () => {
      queryClient.setQueryData(["resources", "detail", path], { ...resource, completed: !resource.completed });
      queryClient.invalidateQueries({ queryKey: ["paths"] });
      if (!resource.completed) toast.success("Ressource terminée, bravo !");
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
  if (!isAuthenticated) {
    return (
      <Button variant="secondary" onClick={() => navigate(`/connexion?next=${encodeURIComponent(`/learning/${resource.slug}`)}`)}>
        Se connecter pour suivre sa progression
      </Button>
    );
  }
  return (
    <Button variant={resource.completed ? "secondary" : "primary"} loading={toggle.isPending} onClick={() => toggle.mutate()}>
      {resource.completed ? <CheckCircle2 className="w-4 h-4 text-emerald-600" aria-hidden="true" /> : null}
      {resource.completed ? "Terminé" : "Marquer comme terminé"}
    </Button>
  );
}

export function ResourceDetail() {
  const { slug } = useParams();
  const query = useDetail("resources", `/learning/resources/${slug}/`);
  useTrackView(query.data ? `/learning/resources/${slug}/view/` : null);

  return (
    <DetailState query={query} backTo="/learning" backLabel="Toutes les ressources">
      {(resource) => (
        <>
          <Seo title={resource.title} description={resource.description.slice(0, 160)} image={resource.cover} />
          <header className="container-page max-w-4xl pt-12">
            <div className="flex flex-wrap gap-2">
              <Badge tone="brand">{LABELS.resourceKind[resource.kind]}</Badge>
              <Badge>{LABELS.level[resource.level]}</Badge>
              <Badge>{LABELS.topic[resource.topic]}</Badge>
            </div>
            <h1 className="text-4xl md:text-5xl font-bold mt-4">{resource.title}</h1>
            <p className="text-lg text-muted mt-4">{resource.description}</p>
            <p className="text-sm text-muted mt-4">
              {resource.author && `Par ${resource.author.name}`}
              {resource.duration_minutes > 0 && ` · ${resource.duration_minutes} min`}
            </p>
          </header>
          <div className="container-page max-w-4xl py-10 space-y-10">
            {resource.kind === "video" && <VideoPlayer player={resource.player} title={resource.title} />}
            {resource.file && (
              <ButtonLink to={resource.file} size="lg">
                <Download className="w-5 h-5" aria-hidden="true" /> Télécharger la ressource
              </ButtonLink>
            )}
            {resource.body && <RichText>{resource.body}</RichText>}
            <div className="pt-6 border-t border-line">
              <CompleteButton resource={resource} />
            </div>
          </div>
        </>
      )}
    </DetailState>
  );
}

export function PathDetail() {
  const { slug } = useParams();
  const query = useDetail("paths", `/learning/paths/${slug}/`);
  return (
    <DetailState query={query} backTo="/learning" backLabel="Tous les parcours">
      {(path) => {
        const { completed, total } = path.progress;
        const percent = total ? Math.round((completed / total) * 100) : 0;
        return (
          <>
            <Seo title={path.title} description={path.description.slice(0, 160)} image={path.cover} />
            <PageHeader eyebrow={`Parcours · ${LABELS.level[path.level]} · ${LABELS.topic[path.topic]}`} title={path.title} text={path.description}>
              {completed > 0 && (
                <div className="mt-8 max-w-md">
                  <p className="text-sm text-white/70 mb-2">
                    Progression : {completed}/{total}
                  </p>
                  <div className="h-2 rounded-full bg-white/15" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
                    <div className="h-2 rounded-full bg-sky" style={{ width: `${percent}%` }} />
                  </div>
                </div>
              )}
            </PageHeader>
            <ol className="container-page max-w-3xl py-12 space-y-4">
              {path.steps.map((step, index) => (
                <li key={step.id}>
                  <Link to={`/learning/${step.slug}`} className="flex items-center gap-4 rounded-2xl bg-white border border-line p-5 hover:border-brand">
                    {step.completed ? (
                      <CheckCircle2 className="w-6 h-6 text-emerald-600 shrink-0" aria-label="Terminé" />
                    ) : (
                      <Circle className="w-6 h-6 text-line shrink-0" aria-hidden="true" />
                    )}
                    <span className="flex-1">
                      <span className="block text-xs font-ui font-bold text-muted">Étape {index + 1} · {LABELS.resourceKind[step.kind]}</span>
                      <span className="font-semibold">{step.title}</span>
                    </span>
                    {step.duration_minutes > 0 && <span className="text-sm text-muted">{step.duration_minutes} min</span>}
                  </Link>
                </li>
              ))}
            </ol>
          </>
        );
      }}
    </DetailState>
  );
}
