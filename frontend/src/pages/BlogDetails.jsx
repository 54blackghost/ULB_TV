import { useEffect } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { toast } from "react-hot-toast";
import { Clock, Eye, Heart, Share2 } from "lucide-react";
import Markdown from "react-markdown";
import BlogCard from "../components/site/BlogCard";
import Loading from "../components/site/Loading";
import StateMessage from "../components/site/StateMessage";
import { useArticle, useRelatedArticles } from "../hooks/useArticles";
import { api, getErrorMessage } from "../lib/api";
import { formatCount, formatDate } from "../lib/format";

const BODY_STYLES =
  "text-lg leading-relaxed text-foreground/90 [&>*+*]:mt-6 [&_h2]:text-2xl [&_h2]:font-semibold [&_h2]:mt-12 " +
  "[&_h3]:text-xl [&_h3]:font-semibold [&_a]:text-cyan-glow [&_a]:underline [&_ul]:list-disc [&_ul]:pl-6 " +
  "[&_ol]:list-decimal [&_ol]:pl-6 [&_li+li]:mt-2 [&_blockquote]:border-l-2 [&_blockquote]:border-primary " +
  "[&_blockquote]:pl-5 [&_blockquote]:text-muted-foreground [&_img]:rounded-xl [&_pre]:overflow-x-auto " +
  "[&_pre]:rounded-xl [&_pre]:bg-card [&_pre]:p-5 [&_pre]:text-sm [&_code]:font-mono";

async function shareArticle(article) {
  const url = window.location.href;
  try {
    if (navigator.share) {
      await navigator.share({ title: article.title, text: article.excerpt, url });
    } else {
      await navigator.clipboard.writeText(url);
      toast.success("Lien copié");
    }
  } catch (error) {
    // AbortError : le lecteur a simplement fermé la fenêtre de partage.
    if (error.name !== "AbortError") toast.error("Le lien n'a pas pu être partagé.");
  }
}

const BlogDetails = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { data: article, isPending, isError, error, refetch } = useArticle(slug);
  const { data: related = [] } = useRelatedArticles(slug, Boolean(article));
  const loadedSlug = article?.slug;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [slug]);

  useEffect(() => {
    if (!loadedSlug) return;
    // Statistique non essentielle : un échec ne doit pas gêner la lecture.
    api.post(`/articles/${encodeURIComponent(loadedSlug)}/view/`).catch(() => {});
  }, [loadedSlug]);

  const pageTitle = article ? article.meta_title || article.title : null;
  useEffect(() => {
    if (pageTitle) document.title = `${pageTitle} | ULB TV`;
  }, [pageTitle]);

  if (isPending) return <Loading />;
  if (isError) {
    const notFound = error.response?.status === 404;
    return (
      <main className="pt-32">
        <StateMessage
          title={notFound ? "Article introuvable" : "Article indisponible"}
          text={notFound ? "Il a peut-être été retiré ou déplacé." : getErrorMessage(error)}
          actionLabel={notFound ? "Voir tous les articles" : "Réessayer"}
          onAction={notFound ? () => navigate("/blogs") : refetch}
        />
      </main>
    );
  }

  const description = article.meta_description || article.excerpt;

  return (
    <main className="pt-32 pb-20 px-6">
      {/* React 19 place ces balises dans <head> */}
      <meta name="description" content={description} />
      <meta property="og:type" content="article" />
      <meta property="og:title" content={pageTitle} />
      <meta property="og:description" content={description} />
      {article.cover && <meta property="og:image" content={article.cover} />}

      <article className="max-w-3xl mx-auto">
        <Link to={`/blogs?category=${article.category.slug}`} className="text-sm font-medium text-cyan-glow">
          {article.category.name}
        </Link>
        <h1 className="text-3xl md:text-5xl font-bold leading-tight mt-3 text-balance">{article.title}</h1>
        <p className="text-xl text-muted-foreground mt-5">{article.excerpt}</p>

        {article.is_sponsored && (
          <p className="mt-5 inline-block rounded-full border border-border px-4 py-1.5 text-sm">
            Contenu sponsorisé par {article.sponsor_name}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 mt-6 text-sm text-muted-foreground">
          <Link to={`/blogs?author=${article.author.slug}`} className="text-foreground font-medium hover:underline">
            {article.author.name}
          </Link>
          <time dateTime={article.published_at}>{formatDate(article.published_at)}</time>
          <span className="flex items-center gap-1.5">
            <Clock className="w-4 h-4" aria-hidden="true" /> {article.reading_time} min de lecture
          </span>
          <span className="flex items-center gap-1.5" aria-label={`${article.view_count} vues`}>
            <Eye className="w-4 h-4" aria-hidden="true" /> {formatCount(article.view_count)}
          </span>
          <span className="flex items-center gap-1.5" aria-label={`${article.reaction_count} réactions`}>
            <Heart className="w-4 h-4" aria-hidden="true" /> {formatCount(article.reaction_count)}
          </span>
          <button
            type="button"
            onClick={() => shareArticle(article)}
            className="flex items-center gap-1.5 cursor-pointer hover:text-foreground transition"
          >
            <Share2 className="w-4 h-4" aria-hidden="true" /> Partager
          </button>
        </div>

        {article.cover && (
          <img src={article.cover} alt={article.cover_alt} className="w-full aspect-video object-cover rounded-2xl mt-10" />
        )}

        <div className={`mt-10 ${BODY_STYLES}`}>
          <Markdown>{article.body}</Markdown>
        </div>

        {article.images.length > 0 && (
          <div className="grid sm:grid-cols-2 gap-4 mt-12">
            {article.images.map((image) => (
              <figure key={image.id}>
                <img src={image.image} alt={image.caption} loading="lazy" className="w-full rounded-xl" />
                {image.caption && (
                  <figcaption className="text-sm text-muted-foreground mt-2">{image.caption}</figcaption>
                )}
              </figure>
            ))}
          </div>
        )}

        {article.tags.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-12">
            {article.tags.map((tag) => (
              <Link
                key={tag.slug}
                to={`/blogs?tag=${tag.slug}`}
                className="rounded-full border border-border px-3 py-1 text-sm text-muted-foreground hover:text-foreground"
              >
                {tag.name}
              </Link>
            ))}
          </div>
        )}
      </article>

      {related.length > 0 && (
        <section className="max-w-6xl mx-auto mt-20">
          <h2 className="text-2xl font-semibold mb-6">À lire ensuite</h2>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {related.map((blog) => (
              <BlogCard key={blog.id} blog={blog} />
            ))}
          </div>
        </section>
      )}
    </main>
  );
};

export default BlogDetails;
