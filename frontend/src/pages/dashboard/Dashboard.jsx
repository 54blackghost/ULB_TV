/*
 * Tableau de bord de l'équipe. Chaque rubrique n'apparaît qu'avec la capacité correspondante ;
 * le backend vérifie de toute façon chaque requête (aucun contrôle n'est seulement côté site).
 */
import { useState } from "react";
import { Link, NavLink, Navigate, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  FileText,
  GraduationCap,
  Inbox,
  Mail,
  Megaphone,
  MessageSquare,
  Mic,
  Radio,
  Settings,
  ShieldCheck,
  Users,
  Video,
} from "lucide-react";
import { toast } from "react-hot-toast";
import { Field, formValues, useFormSubmit } from "@/components/common/form";
import Seo from "@/components/common/Seo";
import { Button, Notice, StateMessage } from "@/components/common/ui";
import { AreaChart, BarList, fillDays } from "@/components/dashboard/charts";
import ResourceManager from "@/components/dashboard/ResourceManager";
import { QueryState } from "@/components/content/media";
import { useAuth } from "@/context/AuthContext";
import { api, getErrorMessage } from "@/lib/api";
import { formatCount, timeAgo } from "@/lib/format";
import * as C from "./config";

const SECTIONS = [
  { path: "", label: "Vue d'ensemble", icon: BarChart3, capability: "analytics.view", element: () => <Overview /> },
  {
    path: "articles",
    label: "Articles",
    icon: FileText,
    tabs: [
      { label: "Articles", config: C.articles, capability: "articles.write" },
      { label: "Auteurs", config: C.authors, capability: "articles.edit_any" },
      { label: "Rubriques", config: C.categories, capability: "categories.manage" },
      { label: "Mots-clés", config: C.tags, capability: "categories.manage" },
    ],
  },
  { path: "commentaires", label: "Commentaires", icon: MessageSquare, capability: "comments.moderate", element: () => <Moderation /> },
  {
    path: "propositions",
    label: "Propositions",
    icon: ShieldCheck,
    tabs: [
      { label: "Startups", config: C.startups, capability: "startups.manage" },
      { label: "Événements", config: C.events, capability: "events.manage" },
      { label: "Créateurs", config: C.creators, capability: "creators.manage" },
    ],
  },
  { path: "videos", label: "Vidéos", icon: Video, tabs: [{ label: "Vidéos", config: C.videos, capability: "videos.manage" }] },
  {
    path: "podcasts",
    label: "Podcasts",
    icon: Mic,
    tabs: [
      { label: "Épisodes", config: C.episodes, capability: "podcasts.manage" },
      { label: "Émissions", config: C.shows, capability: "podcasts.manage" },
      { label: "Invités", config: C.guests, capability: "podcasts.manage" },
    ],
  },
  { path: "live", label: "Live", icon: Radio, tabs: [{ label: "Directs", config: C.lives, capability: "lives.manage" }] },
  {
    path: "learning",
    label: "Learning",
    icon: GraduationCap,
    tabs: [
      { label: "Ressources", config: C.resources, capability: "learning.manage" },
      { label: "Parcours", config: C.paths, capability: "learning.manage" },
    ],
  },
  { path: "publicites", label: "Publicités", icon: Megaphone, tabs: [{ label: "Campagnes", config: C.campaigns, capability: "ads.manage" }] },
  { path: "newsletter", label: "Newsletter", icon: Mail, capability: "newsletter.manage", element: () => <NewsletterPanel /> },
  {
    path: "demandes",
    label: "Demandes",
    icon: Inbox,
    tabs: [
      { label: "Contact", config: C.contactRequests, capability: "requests.manage" },
      { label: "Partenariats", config: C.partnershipRequests, capability: "requests.manage" },
      { label: "Partenaires", config: C.partners, capability: "requests.manage" },
    ],
  },
  { path: "utilisateurs", label: "Utilisateurs", icon: Users, tabs: [{ label: "Utilisateurs", config: C.users, capability: "users.manage" }] },
  { path: "parametres", label: "Paramètres", icon: Settings, capability: "settings.manage", element: () => <SiteSettings /> },
];

/** Rubriques visibles pour l'utilisateur, avec leurs seuls onglets autorisés. */
export function useDashboardSections() {
  const { can } = useAuth();
  return SECTIONS.map((section) => ({ ...section, tabs: section.tabs?.filter((tab) => can(tab.capability)) })).filter((section) =>
    section.tabs ? section.tabs.length > 0 : can(section.capability),
  );
}

function Tabs({ tabs }) {
  const [searchParams, setSearchParams] = useSearchParams();
  const active = tabs.find((tab) => tab.config.key === searchParams.get("onglet")) ?? tabs[0];
  return (
    <>
      {tabs.length > 1 && (
        <div role="tablist" className="flex flex-wrap gap-1 mb-6 border-b border-line">
          {tabs.map((tab) => (
            <button
              key={tab.config.key}
              type="button"
              role="tab"
              aria-selected={tab === active}
              onClick={() => setSearchParams({ onglet: tab.config.key })}
              className={`px-4 py-2.5 -mb-px border-b-2 font-ui text-sm font-semibold cursor-pointer ${tab === active ? "border-brand text-brand" : "border-transparent text-muted hover:text-ink"}`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}
      <ResourceManager key={active.config.key} config={active.config} />
    </>
  );
}

export default function Dashboard() {
  const { section: path = "" } = useParams();
  const sections = useDashboardSections();
  const section = sections.find((item) => item.path === path);

  if (!sections.length) {
    return (
      <div className="container-page py-16">
        <Seo title="Tableau de bord" noIndex />
        <StateMessage title="Accès réservé à l'équipe" text="Votre compte n'a accès à aucune rubrique du tableau de bord." actionLabel="Retour à mon profil" actionTo="/profil" />
      </div>
    );
  }
  if (!section) return <Navigate to={`/tableau-de-bord/${sections[0].path}`} replace />;

  return (
    <div className="container-page py-8 grid lg:grid-cols-[220px_1fr] gap-8">
      <Seo title={`${section.label} · Tableau de bord`} noIndex />
      <nav aria-label="Rubriques du tableau de bord" className="min-w-0 lg:sticky lg:top-24 self-start">
        <p className="font-ui text-xs font-bold uppercase tracking-wider text-muted mb-3 px-3">Tableau de bord</p>
        <ul className="flex lg:flex-col gap-1 overflow-x-auto pb-2 lg:pb-0">
          {sections.map(({ path: itemPath, label, icon: Icon }) => (
            <li key={itemPath} className="shrink-0">
              <NavLink
                to={`/tableau-de-bord/${itemPath}`}
                end
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-xl px-3 py-2 font-ui text-sm font-semibold transition ${isActive ? "bg-navy text-white" : "text-ink hover:bg-white"}`
                }
              >
                <Icon className="w-4 h-4" aria-hidden="true" /> {label}
              </NavLink>
            </li>
          ))}
        </ul>
      </nav>
      <div className="min-w-0">
        <h1 className="text-3xl font-bold mb-6">{section.label}</h1>
        {section.element ? section.element() : <Tabs key={section.path} tabs={section.tabs} />}
      </div>
    </div>
  );
}

const TOTALS = [
  ["views", "Lectures"],
  ["articles", "Articles en ligne"],
  ["videos", "Vidéos"],
  ["podcast_episodes", "Épisodes"],
  ["users", "Membres"],
  ["subscribers", "Abonnés newsletter"],
  ["startups", "Startups"],
  ["events", "Événements"],
  ["creators", "Créateurs"],
  ["learning_resources", "Ressources Learning"],
  ["comments", "Commentaires"],
  ["reactions", "Réactions"],
];
const TO_REVIEW = [
  ["articles", "Articles en relecture", "/tableau-de-bord/articles"],
  ["comments", "Commentaires à modérer", "/tableau-de-bord/commentaires"],
  ["startups", "Startups proposées", "/tableau-de-bord/propositions?onglet=startups"],
  ["events", "Événements proposés", "/tableau-de-bord/propositions?onglet=events"],
  ["creators", "Profils créateurs", "/tableau-de-bord/propositions?onglet=creators"],
  ["contact_requests", "Messages de contact", "/tableau-de-bord/demandes?onglet=contact-requests"],
  ["partnership_requests", "Demandes de partenariat", "/tableau-de-bord/demandes?onglet=partnership-requests"],
];
const CONTENT_LABELS = { article: "Articles", video: "Vidéos", podcastepisode: "Podcasts", resource: "Learning", livestream: "Live" };

function Overview() {
  const query = useQuery({ queryKey: ["analytics"], queryFn: async () => (await api.get("/analytics/overview/")).data });
  if (query.isPending) return <p className="text-muted">Chargement des statistiques…</p>;
  if (query.isError) return <Notice tone="error">{getErrorMessage(query.error)}</Notice>;
  const data = query.data;
  const pending = TO_REVIEW.filter(([key]) => data.to_review[key] > 0);

  return (
    <div className="space-y-8">
      <section aria-labelledby="todo-title" className="rounded-2xl bg-white border border-line p-6">
        <h2 id="todo-title" className="text-lg font-bold">À traiter</h2>
        {pending.length === 0 ? (
          <p className="text-muted mt-2">Rien en attente. Tout est à jour.</p>
        ) : (
          <ul className="mt-4 grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {pending.map(([key, label, to]) => (
              <li key={key}>
                <Link to={to} className="flex items-center justify-between rounded-xl bg-mist px-4 py-3 hover:bg-brand/10">
                  <span className="text-sm font-semibold">{label}</span>
                  <span className="font-display text-xl font-bold text-brand tabular-nums">{data.to_review[key]}</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-label="Chiffres clés">
        <dl className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
          {TOTALS.map(([key, label]) => (
            <div key={key} className="rounded-2xl bg-white border border-line p-4">
              <dt className="text-xs font-ui font-bold uppercase tracking-wider text-muted">{label}</dt>
              <dd className="font-display text-3xl font-bold mt-1 tabular-nums">{formatCount(data.totals[key])}</dd>
            </div>
          ))}
        </dl>
        <p className="text-xs text-muted mt-2">Lectures : total cumulé des articles, vidéos, épisodes et ressources, une par visiteur et par heure.</p>
      </section>

      <AreaChart title="Lectures, 30 derniers jours" unit="Lectures" points={fillDays(data.views_by_day, 30, "views")} />
      <div className="grid lg:grid-cols-2 gap-6">
        <AreaChart title="Inscriptions de membres" unit="Inscriptions" points={fillDays(data.signups_by_day)} height={150} />
        <AreaChart title="Abonnés newsletter confirmés" unit="Abonnés" points={fillDays(data.subscribers_by_day)} height={150} />
      </div>
      <div className="grid lg:grid-cols-2 gap-6">
        <BarList
          title="Lectures par type de contenu (30 jours)"
          items={Object.entries(data.views_by_content)
            .map(([key, value]) => ({ label: CONTENT_LABELS[key] ?? key, value }))
            .sort((a, b) => b.value - a.value)}
        />
        <figure className="min-w-0 rounded-2xl bg-white border border-line p-5">
          <figcaption className="font-ui text-sm font-semibold text-muted">Articles les plus lus</figcaption>
          {data.top_articles.length === 0 ? (
            <p className="text-sm text-muted mt-4">Pas encore d'article publié.</p>
          ) : (
            <ol className="mt-4 space-y-3">
              {data.top_articles.map((article, index) => (
                <li key={article.slug} className="flex items-center gap-3 text-sm">
                  <span className="w-6 text-muted tabular-nums">{index + 1}.</span>
                  <Link to={`/blog/${article.slug}`} className="flex-1 truncate hover:text-brand">
                    {article.title}
                  </Link>
                  <span className="tabular-nums font-semibold">{formatCount(article.view_count)}</span>
                </li>
              ))}
            </ol>
          )}
        </figure>
      </div>
    </div>
  );
}

function Moderation() {
  const queryClient = useQueryClient();
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ["moderation", page],
    queryFn: async () => (await api.get("/comments/moderation/", { params: { page } })).data,
  });
  const moderate = useMutation({
    mutationFn: ({ id, action }) => api.post(`/comments/${id}/${action}/`),
    onSuccess: (_, { action }) => {
      toast.success(action === "approve" ? "Commentaire publié" : "Commentaire masqué");
      queryClient.invalidateQueries({ queryKey: ["moderation"] });
      queryClient.invalidateQueries({ queryKey: ["analytics"] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return (
    <QueryState query={query} skeleton={<p className="text-muted">Chargement…</p>} empty={<p className="rounded-2xl bg-white border border-line p-8 text-center text-muted">Aucun commentaire à modérer.</p>}>
      {(items, data) => (
        <>
          <p className="text-sm text-muted mb-4">Commentaires en attente (liens multiples, signalés trois fois) et commentaires signalés, les plus signalés d'abord.</p>
          <ul className="space-y-4">
            {items.map((comment) => (
              <li key={comment.id} className="rounded-2xl bg-white border border-line p-5">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
                  <span className="font-semibold">{comment.author.name}</span>
                  <span className="text-muted">{timeAgo(comment.created_at)}</span>
                  <Link to={`/blog/${comment.article}#commentaires`} target="_blank" className="text-brand underline">
                    Voir l'article
                  </Link>
                  {comment.status === "pending" && <span className="text-amber-700 font-semibold">En attente</span>}
                  {comment.open_reports > 0 && (
                    <span className="text-live font-semibold">
                      {comment.open_reports} signalement{comment.open_reports > 1 ? "s" : ""}
                    </span>
                  )}
                </div>
                <p className="mt-3 whitespace-pre-line break-words">{comment.body}</p>
                <div className="flex gap-2 mt-4">
                  <Button size="sm" loading={moderate.isPending && moderate.variables?.id === comment.id && moderate.variables?.action === "approve"} onClick={() => moderate.mutate({ id: comment.id, action: "approve" })}>
                    Publier
                  </Button>
                  <Button size="sm" variant="danger" loading={moderate.isPending && moderate.variables?.id === comment.id && moderate.variables?.action === "hide"} onClick={() => moderate.mutate({ id: comment.id, action: "hide" })}>
                    Masquer
                  </Button>
                </div>
              </li>
            ))}
          </ul>
          {(data.next || page > 1) && (
            <div className="flex gap-2 mt-6">
              <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                Précédent
              </Button>
              <Button variant="secondary" size="sm" disabled={!data.next} onClick={() => setPage(page + 1)}>
                Suivant
              </Button>
            </div>
          )}
        </>
      )}
    </QueryState>
  );
}

function NewsletterPanel() {
  const stats = useQuery({ queryKey: ["newsletter-stats"], queryFn: async () => (await api.get("/newsletter/subscribers/stats/")).data });
  return (
    <div className="space-y-8">
      {stats.data && (
        <div className="grid sm:grid-cols-3 gap-4">
          {[
            ["confirmed", "Abonnés confirmés"],
            ["pending", "En attente de confirmation"],
            ["unsubscribed", "Désabonnés"],
          ].map(([key, label]) => (
            <div key={key} className="rounded-2xl bg-white border border-line p-4">
              <p className="text-xs font-ui font-bold uppercase tracking-wider text-muted">{label}</p>
              <p className="font-display text-3xl font-bold mt-1 tabular-nums">{formatCount(stats.data[key])}</p>
            </div>
          ))}
        </div>
      )}
      <Tabs
        tabs={[
          { label: "Campagnes", config: C.newsletterCampaigns },
          { label: "Abonnés", config: C.subscribers },
        ]}
      />
      <p className="text-xs text-muted">
        Les emails partent par la commande planifiée <code>send_newsletter</code> (voir docs/INSTALLATION.md). Sans elle, une campagne lancée reste « en cours d'envoi ».
      </p>
    </div>
  );
}

const SETTINGS_FIELDS = [
  ["contact_email", "Email de contact", "email"],
  ["contact_phone", "Téléphone", "tel"],
  ["whatsapp_url", "Lien WhatsApp", "url"],
  ["youtube_url", "YouTube", "url"],
  ["facebook_url", "Facebook", "url"],
  ["instagram_url", "Instagram", "url"],
  ["linkedin_url", "LinkedIn", "url"],
  ["x_url", "X (Twitter)", "url"],
];

function SiteSettings() {
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ["settings"], queryFn: async () => (await api.get("/settings/")).data });
  const { mutate, isPending, errors, generalError } = useFormSubmit((values) => api.patch("/settings/", values), {
    onSuccess: ({ data }) => {
      queryClient.setQueryData(["settings"], data);
      toast.success("Paramètres enregistrés");
    },
  });
  if (query.isPending) return <p className="text-muted">Chargement…</p>;
  if (query.isError) return <Notice tone="error">{getErrorMessage(query.error)}</Notice>;
  return (
    <form
      noValidate
      className="rounded-2xl bg-white border border-line p-6 space-y-5 max-w-3xl"
      onSubmit={(event) => {
        event.preventDefault();
        mutate(formValues(event.currentTarget));
      }}
    >
      <p className="text-sm text-muted">Coordonnées et réseaux affichés dans le pied de page et sur la page Contact. Un champ vide n'est pas affiché.</p>
      {generalError && <Notice tone="error">{generalError}</Notice>}
      <div className="grid sm:grid-cols-2 gap-5">
        {SETTINGS_FIELDS.map(([name, label, type]) => (
          <Field key={name} label={label} name={name} type={type} defaultValue={query.data[name]} error={errors[name]} />
        ))}
      </div>
      <Button type="submit" loading={isPending}>
        Enregistrer
      </Button>
    </form>
  );
}
