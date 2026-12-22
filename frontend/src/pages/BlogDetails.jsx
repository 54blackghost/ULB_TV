import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, Clock, Eye } from "lucide-react";
import { toast } from "react-hot-toast";
import Seo from "@/components/common/Seo";
import { Spinner, StateMessage } from "@/components/common/ui";
import Comments from "@/components/content/Comments";
import { ArticleCard, SponsorBadge } from "@/components/content/cards";
import { AdSlot, ShareButton, useTrackView } from "@/components/content/media";
import RichText from "@/components/content/RichText";
import { useAuth } from "@/context/AuthContext";
import { useChoices, useDetail } from "@/hooks/useApi";
import { api, getErrorMessage } from "@/lib/api";
import { formatCount, formatDate } from "@/lib/format";

function Reactions({ article }) {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: choices } = useChoices();
  const path = `/articles/${article.slug}/`;
  const update = (data) => queryClient.setQueryData(["articles", "detail", path], data);

  const react = useMutation({
    mutationFn: (kind) =>
      kind === article.my_reaction ? api.delete(`${path}reaction/`) : api.put(`${path}reaction/`, { kind }),
    onSuccess: ({ data }) => update(data),
    onError: (error) => toast.error(getErrorMessage(error)),
  });
  const save = useMutation({
    mutationFn: () => (article.is_saved ? api.delete(`${path}save/`) : api.put(`${path}save/`)),
    onSuccess: () => {
      update({ ...article, is_saved: !article.is_saved });
      queryClient.invalidateQueries({ queryKey: ["saved"] });
      toast.success(article.is_saved ? "Retiré de vos lectures" : "Ajouté à vos lectures");
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
  const requireLogin = (action) => () =>
    isAuthenticated ? action() : navigate(`/connexion?next=${encodeURIComponent(`/blog/${article.slug}`)}`);

  return (
    <div className="flex flex-wrap items-center gap-2 py-6 border-y border-line mt-12">
      <span className="font-ui text-sm font-semibold mr-2">Cet article vous a plu ?</span>
      {(choices?.reaction_kinds ?? []).map((kind) => {
        const active = article.my_reaction === kind.value;
        return (
          <button
            key={kind.value}
            type="button"
            aria-pressed={active}
            disabled={react.isPending}
            onClick={requireLogin(() => react.mutate(kind.value))}
            className={`rounded-full px-4 py-2 text-sm font-ui font-semibold border transition cursor-pointer ${
              active ? "bg-brand text-white border-brand" : "bg-white border-line hover:border-brand"
            }`}
          >
            {kind.label}
          </button>
        );
      })}
      <span className="text-sm text-muted ml-1">{article.reaction_count} réaction{article.reaction_count > 1 ? "s" : ""}</span>
      <button
        type="button"
        onClick={requireLogin(() => save.mutate())}
        aria-pressed={article.is_saved}
        className="ml-auto inline-flex items-center gap-1.5 text-sm font-ui font-semibold hover:text-brand cursor-pointer"
      >
        <Bookmark className={`w-4 h-4 ${article.is_saved ? "fill-brand text-brand" : ""}`} aria-hidden="true" />
        {article.is_saved ? "Sauvegardé" : "Lire plus tard"}
      </button>
    </div>
  );
}

function Related({ slug }) {
  const related = useQuery({
    queryKey: ["articles", "related", slug],
    queryFn: async () => (await api.get(`/articles/${slug}/related/`)).data,
  });
  if (!related.data?.length) return null;
  return (
    <section className="bg-white border-t border-line">
      <div className="container-page py-16">
        <h2 className="text-2xl font-bold mb-8">À lire aussi</h2>
        <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {related.data.map((article) => (
            <ArticleCard key={article.id} article={article} />
          ))}
        </div>
      </div>
    </section>
  );
}

export default function BlogDetails() {
  const { slug } = useParams();
  const query = useDetail("articles", `/articles/${slug}/`);
  useTrackView(query.data ? `/articles/${slug}/view/` : null);

  if (query.isPending) return <Spinner />;
  if (query.isError) {
    const missing = query.error.response?.status === 404;
    return (
      <div className="container-page py-16">
        <StateMessage
          title={missing ? "Article introuvable" : "Article indisponible"}
          text={missing ? "Il a peut-être été déplacé ou retiré." : getErrorMessage(query.error)}
          actionLabel="Retour au magazine"
          actionTo="/blog"
        />
      </div>
    );
  }

  const article = query.data;
  return (
    <>
      <Seo
        title={article.meta_title || article.title}
        description={article.meta_description || article.excerpt}
        image={article.cover}
        type="article"
      />
      <article>
        <header className="container-page max-w-4xl pt-12">
          <nav aria-label="Fil d'Ariane" className="font-ui text-sm text-muted">
            <Link to="/blog" className="hover:text-brand">
              Magazine
            </Link>{" "}
            /{" "}
            <Link to={`/blog?category=${article.category.slug}`} className="text-brand font-semibold">
              {article.category.name}
            </Link>
          </nav>
          <h1 className="text-4xl md:text-5xl font-bold mt-4 leading-tight">{article.title}</h1>
          <p className="text-xl text-muted mt-5">{article.excerpt}</p>
          {article.is_sponsored && (
            <div className="mt-4">
              <SponsorBadge name={article.sponsor_name} />
            </div>
          )}
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 mt-8 text-sm text-muted">
            <span className="flex items-center gap-2">
              {article.author.avatar && <img src={article.author.avatar} alt="" className="w-9 h-9 rounded-full object-cover" />}
              <span>
                <span className="block font-semibold text-ink">{article.author.name}</span>
                {article.author.job_title}
              </span>
            </span>
            <span>{formatDate(article.published_at)}</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="w-4 h-4" aria-hidden="true" /> {article.reading_time} min de lecture
            </span>
            <span className="inline-flex items-center gap-1">
              <Eye className="w-4 h-4" aria-hidden="true" /> {formatCount(article.view_count)} lectures
            </span>
            <ShareButton title={article.title} text={article.excerpt} className="ml-auto" />
          </div>
        </header>
        {article.cover && (
          <figure className="container-page max-w-5xl mt-10">
            <img src={article.cover} alt={article.cover_alt} className="w-full rounded-3xl" />
          </figure>
        )}
        <div className="container-page max-w-3xl mt-10">
          <RichText>{article.body}</RichText>
          {article.images.length > 0 && (
            <div className="grid sm:grid-cols-2 gap-4 mt-10">
              {article.images.map((image) => (
                <figure key={image.id}>
                  <img src={image.image} alt={image.caption} loading="lazy" className="rounded-2xl w-full" />
                  {image.caption && <figcaption className="text-sm text-muted mt-2">{image.caption}</figcaption>}
                </figure>
              ))}
            </div>
          )}
          {article.tags.length > 0 && (
            <ul className="flex flex-wrap gap-2 mt-10">
              {article.tags.map((tag) => (
                <li key={tag.slug}>
                  <Link to={`/recherche?q=${encodeURIComponent(tag.name)}`} className="rounded-full bg-white border border-line px-3 py-1 text-sm hover:border-brand">
                    #{tag.name}
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <AdSlot placement="article_inline" className="mt-10" />
          <Reactions article={article} />
          <Comments article={article.slug} />
        </div>
      </article>
      <div className="mt-16">
        <Related slug={slug} />
      </div>
    </>
  );
}
