import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import Seo from "@/components/common/Seo";
import { PageHeader, Spinner, StateMessage } from "@/components/common/ui";
import { SearchBox } from "@/components/content/listing";
import { api, getErrorMessage } from "@/lib/api";

const GROUPS = [
  ["articles", "Articles", "/blog"],
  ["videos", "Vidéos", "/videos"],
  ["podcasts", "Podcasts", "/podcasts"],
  ["startups", "Startups", "/startups"],
  ["events", "Événements", "/evenements"],
  ["creators", "Créateurs", "/createurs"],
  ["learning", "Learning", "/learning"],
];

export default function Search() {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = (searchParams.get("q") ?? "").trim();
  const query = useQuery({
    queryKey: ["search", q],
    queryFn: async () => (await api.get("/search/", { params: { q } })).data,
    enabled: q.length >= 2,
  });
  const groups = query.data ? GROUPS.filter(([key]) => query.data[key]?.length) : [];

  return (
    <>
      <Seo title={q ? `Recherche : ${q}` : "Recherche"} noIndex />
      <PageHeader eyebrow="Recherche" title={q ? `Résultats pour « ${q} »` : "Rechercher sur ULB TV"}>
        <div className="mt-8 max-w-2xl text-ink">
          <SearchBox key={q} value={q} onSearch={(value) => setSearchParams(value ? { q: value } : {})} placeholder="Article, startup, podcast, événement…" />
        </div>
      </PageHeader>
      <div className="container-page py-12">
        {q.length < 2 ? (
          <p className="text-muted">Saisissez au moins deux caractères.</p>
        ) : query.isPending ? (
          <Spinner />
        ) : query.isError ? (
          <StateMessage title="La recherche a échoué" text={getErrorMessage(query.error)} actionLabel="Réessayer" onAction={query.refetch} />
        ) : groups.length === 0 ? (
          <StateMessage title="Aucun résultat" text="Essayez avec d'autres mots-clés." />
        ) : (
          <div className="grid md:grid-cols-2 gap-8">
            {groups.map(([key, label, listPath]) => (
              <section key={key} className="rounded-2xl bg-white border border-line p-6">
                <div className="flex items-baseline justify-between">
                  <h2 className="text-lg font-bold">{label}</h2>
                  <Link to={`${listPath}?search=${encodeURIComponent(q)}`} className="font-ui text-sm font-semibold text-brand">
                    Plus de résultats
                  </Link>
                </div>
                <ul className="mt-4 divide-y divide-line">
                  {query.data[key].map((item) => (
                    <li key={item.url}>
                      <Link to={item.url} className="block py-3 hover:text-brand">
                        {item.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
