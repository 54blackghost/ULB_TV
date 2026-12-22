/* Éléments communs des fiches (startups, événements, créateurs). */
import { Link } from "react-router-dom";
import { ExternalLink } from "lucide-react";
import { Notice } from "@/components/common/ui";
import { LABELS } from "@/lib/format";

/** Liste de liens externes ; les champs vides sont ignorés. */
export function ExternalLinks({ links }) {
  const shown = links.filter(([, url]) => url);
  if (!shown.length) return null;
  return (
    <ul className="space-y-2">
      {shown.map(([label, url]) => (
        <li key={label}>
          <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 text-sm font-semibold text-brand hover:underline">
            <ExternalLink className="w-4 h-4" aria-hidden="true" /> {label}
          </a>
        </li>
      ))}
    </ul>
  );
}

export function InfoList({ items }) {
  const shown = items.filter(([, value]) => value);
  return (
    <dl className="space-y-4">
      {shown.map(([label, value]) => (
        <div key={label}>
          <dt className="font-ui text-xs font-bold uppercase tracking-wider text-muted">{label}</dt>
          <dd className="mt-1">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/** Une fiche non validée n'est visible que de son auteur : on le lui signale. */
export function SubmissionNotice({ item }) {
  if (!item.status || item.status === "approved") return null;
  return (
    <div className="container-page pt-6">
      <Notice tone={item.status === "rejected" ? "error" : "info"}>
        Statut de votre proposition : <strong>{LABELS.submission[item.status]}</strong>. Elle n'est pas visible du public.
      </Notice>
    </div>
  );
}

export function LinkedArticles({ title, articles }) {
  if (!articles?.length) return null;
  return (
    <section className="mt-12">
      <h2 className="text-xl font-bold mb-4">{title}</h2>
      <ul className="grid sm:grid-cols-2 gap-4">
        {articles.map((article) => (
          <li key={article.slug}>
            <Link to={`/blog/${article.slug}`} className="flex gap-3 items-center rounded-xl bg-white border border-line p-3 hover:border-brand">
              {article.cover && <img src={article.cover} alt="" className="w-20 h-14 rounded-lg object-cover" />}
              <span className="font-semibold text-sm">{article.title}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
