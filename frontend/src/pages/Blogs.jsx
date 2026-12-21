import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { Search } from "lucide-react";
import BlogCard from "../components/site/BlogCard";
import Loading from "../components/site/Loading";
import StateMessage from "../components/site/StateMessage";
import BlurCircle from "../components/ui/BlurCircle";
import { useArticles, useCategories } from "../hooks/useArticles";
import { getErrorMessage } from "../lib/api";

const PAGE_SIZE = 12;

const SORTS = [
  { value: "", label: "Plus récents" },
  { value: "-view_count", label: "Plus lus" },
];

const Blogs = () => {
  // Les filtres vivent dans l'URL : une recherche se partage et le bouton retour fonctionne.
  const [params, setParams] = useSearchParams();
  const filters = {
    category: params.get("category") || undefined,
    tag: params.get("tag") || undefined,
    author: params.get("author") || undefined,
    search: params.get("q") || undefined,
    ordering: params.get("tri") || undefined,
    page: Number(params.get("page")) || 1,
    page_size: PAGE_SIZE,
  };
  const { data, isPending, isError, error, refetch, isPlaceholderData } = useArticles(filters);
  const { data: categories = [] } = useCategories();

  useEffect(() => {
    document.title = "Blog | ULB TV";
  }, []);

  const setFilter = (name, value) => {
    const next = new URLSearchParams(params);
    if (value) next.set(name, value);
    else next.delete(name);
    if (name !== "page") next.delete("page");
    setParams(next);
    if (name === "page") window.scrollTo(0, 0);
  };

  const handleSearch = (event) => {
    event.preventDefault();
    setFilter("q", new FormData(event.currentTarget).get("q").trim());
  };

  const pageCount = data ? Math.ceil(data.count / PAGE_SIZE) : 0;
  const chip = (active) =>
    `px-4 py-2 rounded-full text-sm border transition cursor-pointer ${
      active ? "bg-primary border-primary" : "border-border text-muted-foreground hover:text-foreground"
    }`;

  return (
    <main className="relative pt-32 pb-20 px-6 md:px-16 lg:px-24 xl:px-44 overflow-hidden min-h-[80vh]">
      <BlurCircle top="150px" left="0px" />
      <h1 className="text-4xl md:text-5xl font-bold">Le magazine</h1>
      <p className="text-muted-foreground mt-3 max-w-xl">
        L'actualité, les analyses et les récits de la tech africaine.
      </p>

      <div className="flex flex-col sm:flex-row gap-3 mt-8">
        {/* key : le champ se resynchronise quand la recherche change dans l'URL */}
        <form role="search" onSubmit={handleSearch} key={filters.search} className="relative flex-1">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
          <input
            type="search"
            name="q"
            defaultValue={filters.search}
            aria-label="Rechercher un article ou un auteur"
            placeholder="Rechercher un article ou un auteur"
            className="w-full bg-input rounded-full pl-11 pr-4 py-3 text-sm outline-none focus:ring-2 focus:ring-ring"
          />
        </form>
        <select
          aria-label="Trier les articles"
          value={filters.ordering ?? ""}
          onChange={(event) => setFilter("tri", event.target.value)}
          className="bg-input rounded-full px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-ring"
        >
          {SORTS.map((sort) => (
            <option key={sort.value} value={sort.value}>
              {sort.label}
            </option>
          ))}
        </select>
      </div>

      <div className="flex flex-wrap gap-2 mt-5" role="group" aria-label="Catégories">
        <button type="button" aria-pressed={!filters.category} className={chip(!filters.category)} onClick={() => setFilter("category", "")}>
          Toutes
        </button>
        {categories.map((category) => (
          <button
            key={category.slug}
            type="button"
            aria-pressed={filters.category === category.slug}
            className={chip(filters.category === category.slug)}
            onClick={() => setFilter("category", category.slug)}
          >
            {category.name}
          </button>
        ))}
      </div>

      {isPending && <Loading />}
      {isError && (
        <StateMessage
          title="Articles indisponibles"
          text={getErrorMessage(error)}
          actionLabel="Réessayer"
          onAction={refetch}
        />
      )}
      {!isError && data?.count === 0 && (
        <StateMessage
          title="Aucun article trouvé"
          text="Essayez une autre recherche ou une autre catégorie."
          actionLabel="Voir tous les articles"
          onAction={() => setParams({})}
        />
      )}
      {!isError && data?.count > 0 && (
        <div
          aria-busy={isPlaceholderData}
          className={`grid sm:grid-cols-2 lg:grid-cols-3 gap-6 mt-10 transition-opacity ${isPlaceholderData ? "opacity-50" : ""}`}
        >
          {data.results.map((blog) => (
            <BlogCard key={blog.id} blog={blog} />
          ))}
        </div>
      )}

      {!isError && pageCount > 1 && (
        <nav aria-label="Pagination" className="flex items-center justify-center gap-4 mt-12 text-sm">
          <button
            type="button"
            disabled={!data.previous}
            onClick={() => setFilter("page", filters.page - 1)}
            className={`${chip(false)} disabled:opacity-40 disabled:cursor-not-allowed`}
          >
            Précédent
          </button>
          <span>
            Page {filters.page} sur {pageCount}
          </span>
          <button
            type="button"
            disabled={!data.next}
            onClick={() => setFilter("page", filters.page + 1)}
            className={`${chip(false)} disabled:opacity-40 disabled:cursor-not-allowed`}
          >
            Suivant
          </button>
        </nav>
      )}
    </main>
  );
};

export default Blogs;
