import { Link } from "react-router-dom";
import { Clock } from "lucide-react";
import { ButtonLink } from "@/components/common/ui";
import { formatDate } from "@/lib/format";
import heroBackground from "@/assets/hero-bg.jpg";

/**
 * Ouverture de l'accueil : l'article à la une s'il existe, sinon la présentation du média.
 * `secondary` : deux articles récents affichés à côté de la une.
 */
export default function Hero({ article, secondary = [] }) {
  if (!article) {
    return (
      <section className="relative bg-navy text-white overflow-hidden">
        <img src={heroBackground} alt="" className="absolute inset-0 w-full h-full object-cover opacity-25" />
        <div className="absolute inset-0 bg-linear-to-r from-navy via-navy/90 to-navy/40" />
        <div className="container-page relative py-24 md:py-32">
          <p className="font-ui text-sm font-semibold uppercase tracking-wider text-sky">Africa to the World</p>
          <h1 className="text-5xl md:text-6xl font-bold mt-4 max-w-3xl leading-[1.05]">La voix de la tech africaine.</h1>
          <p className="text-lg text-white/75 mt-6 max-w-2xl">
            ULB TV informe, forme et met en lumière celles et ceux qui construisent l'Afrique numérique : startups,
            intelligence artificielle, développeurs, créateurs et entrepreneurs.
          </p>
          <div className="flex flex-wrap gap-3 mt-10">
            <ButtonLink to="/blog" size="lg">
              Lire le magazine
            </ButtonLink>
            <ButtonLink to="/videos" size="lg" variant="outlineLight">
              Regarder les vidéos
            </ButtonLink>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section className="bg-navy text-white">
      <div className="container-page py-10 md:py-14 grid lg:grid-cols-3 gap-8">
        <article className="group relative lg:col-span-2 rounded-3xl overflow-hidden min-h-[420px] flex items-end">
          {article.cover ? (
            <img src={article.cover} alt={article.cover_alt} className="absolute inset-0 w-full h-full object-cover" />
          ) : (
            <img src={heroBackground} alt="" className="absolute inset-0 w-full h-full object-cover opacity-50" />
          )}
          <div className="absolute inset-0 bg-linear-to-t from-navy via-navy/60 to-transparent" />
          <div className="relative p-6 md:p-10">
            <p className="font-ui text-xs font-bold uppercase tracking-wider text-sky">
              À la une · {article.category.name}
              {article.is_sponsored && ` · Sponsorisé par ${article.sponsor_name}`}
            </p>
            <h1 className="text-3xl md:text-5xl font-bold mt-3 leading-tight max-w-3xl">
              <Link to={`/blog/${article.slug}`} className="after:absolute after:inset-0 group-hover:underline decoration-2 underline-offset-4">
                {article.title}
              </Link>
            </h1>
            <p className="text-white/75 mt-4 max-w-2xl line-clamp-2">{article.excerpt}</p>
            <p className="text-sm text-white/60 mt-4 flex flex-wrap gap-x-4 gap-y-1">
              <span>{article.author.name}</span>
              <span>{formatDate(article.published_at)}</span>
              <span className="inline-flex items-center gap-1 whitespace-nowrap">
                <Clock className="w-4 h-4" aria-hidden="true" /> {article.reading_time} min
              </span>
            </p>
          </div>
        </article>
        <div className="flex flex-col gap-6">
          {secondary.map((item) => (
            <article key={item.id} className="group relative flex-1 rounded-2xl bg-navy-soft p-6 flex flex-col">
              <p className="font-ui text-xs font-bold uppercase tracking-wider text-sky">{item.category.name}</p>
              <h2 className="text-xl font-semibold mt-2 leading-snug">
                <Link to={`/blog/${item.slug}`} className="after:absolute after:inset-0 group-hover:text-sky">
                  {item.title}
                </Link>
              </h2>
              <p className="text-sm text-white/60 mt-auto pt-4">
                {item.author.name} · {formatDate(item.published_at)}
              </p>
            </article>
          ))}
          <div className="rounded-2xl border border-white/15 p-6">
            <p className="font-display text-lg font-semibold">La voix de la tech africaine</p>
            <p className="text-sm text-white/65 mt-2">Actualités, startups, IA, podcasts et événements du continent.</p>
            <Link to="/a-propos" className="inline-block font-ui text-sm font-semibold text-sky mt-4 hover:underline">
              Découvrir ULB TV
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
