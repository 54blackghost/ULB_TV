/* Description des modules gérés dans le tableau de bord (champs = sérialiseurs du backend). */
import { StatusBadge } from "@/components/dashboard/ResourceManager";
import { labelOf } from "@/hooks/useApi";
import { formatCount, formatDate, formatDateTime } from "@/lib/format";

const IMAGE = "image/jpeg,image/png,image/webp";
const PUBLICATION = [
  { value: "draft", label: "Brouillon" },
  { value: "published", label: "Publié" },
  { value: "archived", label: "Archivé" },
];
const AUTHORS = { endpoint: "/authors/" };
const CATEGORIES = { endpoint: "/categories/" };

const col = (label, render) => ({ label, render });
const titleCol = col("Titre", (item) => item.title);
const statusCol = col("Statut", (item) => <StatusBadge value={item.status} />);
const dateCol = col("Publication", (item) => (item.published_at ? formatDate(item.published_at) : "—"));
const viewsCol = col("Vues", (item) => formatCount(item.view_count));

const publicationFields = [
  { name: "status", label: "Statut", type: "select", options: PUBLICATION, required: true },
  { name: "published_at", label: "Date de publication", type: "datetime", hint: "Date future : publication programmée. Vide : date du jour à la publication." },
  { name: "is_featured", label: "Mettre à la une", type: "checkbox" },
];
const statusFilter = { name: "status", label: "Tous les statuts", options: PUBLICATION };

export const ARTICLE_STATUSES = [
  { value: "draft", label: "Brouillon" },
  { value: "in_review", label: "En relecture" },
  { value: "scheduled", label: "Programmé" },
  { value: "published", label: "Publié" },
  { value: "archived", label: "Archivé" },
];

export const articles = {
  key: "articles",
  endpoint: "/articles/",
  newLabel: "Nouvel article",
  canCreate: true,
  publicUrl: (item) => (["published", "scheduled"].includes(item.status) ? `/blog/${item.slug}` : null),
  filters: [{ name: "status", label: "Tous les statuts", options: ARTICLE_STATUSES }],
  columns: [titleCol, col("Auteur", (item) => item.author.name), statusCol, dateCol, viewsCol],
  // Le statut ne change que par les actions du workflow éditorial.
  canEdit: (item) => !item || item.status !== "archived",
  lockedText: "Un article archivé ne se modifie plus. Remettez-le en brouillon pour le retravailler.",
  fields: [
    { name: "title", label: "Titre", required: true, wide: true },
    { name: "excerpt", label: "Chapô", type: "textarea", rows: 2, required: true },
    { name: "body", label: "Texte (Markdown)", type: "textarea", rows: 16, required: true, hint: "Titres avec ##, gras avec **texte**, liens avec [texte](https://...)." },
    { name: "category", label: "Rubrique", type: "select", relation: true, optionsFrom: CATEGORIES, required: true },
    { name: "author", label: "Auteur", type: "select", relation: true, optionsFrom: AUTHORS, capability: "articles.edit_any", hint: "Vide : vous-même." },
    { name: "tags", label: "Mots-clés", type: "multiselect", relation: true, optionsFrom: { endpoint: "/tags/" } },
    { name: "cover", label: "Image de couverture", type: "file", accept: IMAGE },
    { name: "cover_alt", label: "Description de l'image (accessibilité)" },
    { name: "is_featured", label: "Mettre à la une", type: "checkbox", capability: "articles.edit_any" },
    { name: "is_sponsored", label: "Contenu sponsorisé", type: "checkbox", capability: "articles.edit_any" },
    { name: "sponsor_name", label: "Nom du sponsor", capability: "articles.edit_any", hint: "Obligatoire pour un contenu sponsorisé." },
    { name: "meta_title", label: "Titre SEO" },
    { name: "meta_description", label: "Description SEO", type: "textarea", rows: 2 },
  ],
  actions: [
    { label: "Envoyer en relecture", path: "submit", when: (item) => item.status === "draft", success: "Envoyé en relecture" },
    { label: "Publier maintenant", path: "publish", primary: true, capability: "articles.publish", when: (item) => ["draft", "in_review"].includes(item.status), success: "Article publié" },
    { label: "Programmer…", path: "publish", capability: "articles.publish", when: (item) => ["draft", "in_review"].includes(item.status), input: { name: "published_at", label: "Date et heure de publication", type: "datetime", required: true }, success: "Publication programmée" },
    { label: "Remettre en brouillon", path: "return-to-draft", capability: "articles.publish", when: (item) => item.status !== "draft", success: "Remis en brouillon" },
    { label: "Archiver", path: "archive", capability: "articles.publish", danger: true, when: (item) => ["published", "scheduled"].includes(item.status), confirm: () => "Archiver cet article ? Il ne sera plus visible.", success: "Article archivé" },
  ],
};

export const videos = {
  key: "videos",
  endpoint: "/videos/",
  newLabel: "Nouvelle vidéo",
  canCreate: true,
  canDelete: () => true,
  publicUrl: (item) => (item.status === "published" ? `/videos/${item.slug}` : null),
  filters: [statusFilter, { name: "format", label: "Tous les formats", choices: "video_formats" }],
  columns: [titleCol, statusCol, dateCol, viewsCol],
  fields: [
    { name: "title", label: "Titre", required: true, wide: true },
    { name: "video_url", label: "Lien de la vidéo", type: "url", required: true, hint: "YouTube, Vimeo, ou fichier .mp4/.webm en https." },
    { name: "format", label: "Format", type: "select", choices: "video_formats", required: true },
    { name: "category", label: "Rubrique", type: "select", relation: true, optionsFrom: CATEGORIES, required: true },
    { name: "presenter", label: "Présentateur", type: "select", relation: true, optionsFrom: AUTHORS },
    { name: "duration_seconds", label: "Durée (secondes)", type: "number" },
    { name: "thumbnail", label: "Miniature", type: "file", accept: IMAGE, hint: "Vide : miniature YouTube automatique." },
    { name: "tags", label: "Mots-clés", type: "multiselect", relation: true, optionsFrom: { endpoint: "/tags/" } },
    { name: "description", label: "Description (Markdown)", type: "textarea" },
    { name: "is_sponsored", label: "Contenu sponsorisé", type: "checkbox" },
    { name: "sponsor_name", label: "Nom du sponsor" },
    ...publicationFields,
  ],
};

export const shows = {
  key: "shows",
  endpoint: "/podcasts/shows/",
  newLabel: "Nouvelle émission",
  canCreate: true,
  canDelete: () => true,
  publicUrl: (item) => (item.status === "published" ? `/podcasts/${item.slug}` : null),
  filters: [statusFilter],
  columns: [titleCol, statusCol, col("Épisodes", (item) => item.episode_count)],
  fields: [
    { name: "title", label: "Titre", required: true, wide: true },
    { name: "category", label: "Rubrique", type: "select", relation: true, optionsFrom: CATEGORIES, required: true },
    { name: "cover", label: "Pochette", type: "file", accept: IMAGE },
    { name: "hosts", label: "Animateurs", type: "multiselect", relation: true, optionsFrom: AUTHORS },
    { name: "description", label: "Description (Markdown)", type: "textarea" },
    { name: "spotify_url", label: "Spotify", type: "url" },
    { name: "apple_podcasts_url", label: "Apple Podcasts", type: "url" },
    { name: "youtube_url", label: "YouTube", type: "url" },
    ...publicationFields,
  ],
};

export const episodes = {
  key: "episodes",
  endpoint: "/podcasts/episodes/",
  newLabel: "Nouvel épisode",
  canCreate: true,
  canDelete: () => true,
  publicUrl: (item) => (item.status === "published" ? `/podcasts/episodes/${item.slug}` : null),
  filters: [statusFilter],
  columns: [titleCol, col("Émission", (item) => `${item.show.title} · S${item.season}E${item.number}`), statusCol, dateCol, viewsCol],
  fields: [
    { name: "title", label: "Titre", required: true, wide: true },
    { name: "show", label: "Émission", type: "select", relation: true, optionsFrom: { endpoint: "/podcasts/shows/", params: { scope: "manage" }, label: "title" }, required: true },
    { name: "season", label: "Saison", type: "number" },
    { name: "number", label: "Numéro", type: "number", required: true },
    { name: "audio_file", label: "Fichier audio", type: "file", accept: "audio/*", hint: "MP3, M4A ou OGG, 150 Mo maximum." },
    { name: "audio_url", label: "Ou lien audio externe", type: "url" },
    { name: "duration_seconds", label: "Durée (secondes)", type: "number" },
    { name: "cover", label: "Image (sinon celle de l'émission)", type: "file", accept: IMAGE },
    { name: "guests", label: "Invités", type: "multiselect", relation: true, optionsFrom: { endpoint: "/podcasts/guests/" } },
    { name: "description", label: "Description (Markdown)", type: "textarea" },
    { name: "spotify_url", label: "Spotify", type: "url" },
    { name: "apple_podcasts_url", label: "Apple Podcasts", type: "url" },
    { name: "youtube_url", label: "YouTube", type: "url" },
    ...publicationFields,
  ],
};

export const guests = {
  key: "guests",
  endpoint: "/podcasts/guests/",
  newLabel: "Nouvel invité",
  canCreate: true,
  canDelete: () => true,
  columns: [col("Nom", (item) => item.name), col("Fonction", (item) => item.job_title || "—")],
  fields: [
    { name: "name", label: "Nom", required: true },
    { name: "job_title", label: "Fonction" },
    { name: "avatar", label: "Photo", type: "file", accept: IMAGE },
    { name: "website", label: "Site web", type: "url" },
    { name: "bio", label: "Biographie", type: "textarea" },
  ],
};

const LIVE_STATES = [
  { value: "scheduled", label: "Programmé" },
  { value: "live", label: "En direct" },
  { value: "ended", label: "Terminé" },
  { value: "cancelled", label: "Annulé" },
];

export const lives = {
  key: "lives",
  endpoint: "/lives/",
  newLabel: "Nouveau direct",
  canCreate: true,
  canDelete: () => true,
  statusOf: (item) => item.state,
  publicUrl: (item) => (item.status === "published" ? `/live/${item.slug}` : null),
  filters: [{ name: "state", label: "Tous les états", options: LIVE_STATES }],
  columns: [titleCol, col("Début", (item) => formatDateTime(item.starts_at)), col("État", (item) => <StatusBadge value={item.state} />), col("Page", (item) => <StatusBadge value={item.status} />)],
  fields: [
    { name: "title", label: "Titre", required: true, wide: true },
    { name: "starts_at", label: "Début prévu", type: "datetime", required: true },
    { name: "stream_url", label: "Lien du direct", type: "url", required: true, hint: "YouTube ou Vimeo." },
    { name: "replay_url", label: "Lien de la rediffusion", type: "url" },
    { name: "presenter", label: "Présentateur", type: "select", relation: true, optionsFrom: AUTHORS },
    { name: "category", label: "Rubrique", type: "select", relation: true, optionsFrom: CATEGORIES },
    { name: "cover", label: "Image", type: "file", accept: IMAGE },
    { name: "description", label: "Description (Markdown)", type: "textarea" },
    ...publicationFields,
  ],
  actions: [
    { label: "Lancer le direct", path: "start", primary: true, when: (item) => item.state === "scheduled", success: "Direct lancé" },
    { label: "Terminer", path: "end", when: (item) => item.state === "live", confirm: () => "Terminer ce direct ?", success: "Direct terminé" },
    { label: "Annuler", path: "cancel", danger: true, when: (item) => item.state === "scheduled", confirm: () => "Annuler ce direct ?", success: "Direct annulé" },
  ],
};

export const resources = {
  key: "resources",
  endpoint: "/learning/resources/",
  newLabel: "Nouvelle ressource",
  canCreate: true,
  canDelete: () => true,
  publicUrl: (item) => (item.status === "published" ? `/learning/${item.slug}` : null),
  filters: [statusFilter, { name: "kind", label: "Tous les formats", choices: "resource_kinds" }],
  columns: [titleCol, statusCol, dateCol],
  fields: [
    { name: "title", label: "Titre", required: true, wide: true },
    { name: "kind", label: "Format", type: "select", choices: "resource_kinds", required: true },
    { name: "topic", label: "Thème", type: "select", choices: "learning_topics", required: true },
    { name: "level", label: "Niveau", type: "select", choices: "learning_levels", required: true },
    { name: "duration_minutes", label: "Durée (minutes)", type: "number" },
    { name: "author", label: "Auteur", type: "select", relation: true, optionsFrom: AUTHORS },
    { name: "cover", label: "Image", type: "file", accept: IMAGE },
    { name: "video_url", label: "Lien vidéo (format vidéo)", type: "url" },
    { name: "file", label: "Fichier à télécharger (PDF ou ZIP)", type: "file" },
    { name: "description", label: "Résumé", type: "textarea", rows: 2 },
    { name: "body", label: "Contenu (Markdown)", type: "textarea", rows: 12 },
    ...publicationFields,
  ],
};

export const paths = {
  key: "paths",
  endpoint: "/learning/paths/",
  newLabel: "Nouveau parcours",
  canCreate: true,
  canDelete: () => true,
  publicUrl: (item) => (item.status === "published" ? `/learning/parcours/${item.slug}` : null),
  filters: [statusFilter],
  columns: [titleCol, statusCol, col("Étapes", (item) => item.steps?.length ?? "—")],
  fields: [
    { name: "title", label: "Titre", required: true, wide: true },
    { name: "topic", label: "Thème", type: "select", choices: "learning_topics", required: true },
    { name: "level", label: "Niveau", type: "select", choices: "learning_levels", required: true },
    { name: "cover", label: "Image", type: "file", accept: IMAGE },
    { name: "description", label: "Description", type: "textarea", rows: 3 },
    { name: "resource_slugs", label: "Ressources, dans l'ordre", type: "list", wide: true, initial: (item) => (item?.steps ?? []).map((step) => step.slug).join(", "), hint: "Identifiants (slugs) séparés par des virgules, ex. : debuter-en-python, les-variables." },
    ...publicationFields,
  ],
};

const SUBMISSION_STATUSES = [
  { value: "pending", label: "En attente" },
  { value: "approved", label: "Validées" },
  { value: "rejected", label: "Refusées" },
];
const reviewActions = (noun) => [
  { label: "Valider", path: "approve", primary: true, when: (item) => item.status !== "approved", success: `${noun} validée et publiée` },
  { label: "Refuser…", path: "reject", danger: true, when: (item) => item.status === "pending", input: { name: "note", label: "Motif transmis à l'auteur (facultatif)", type: "textarea" }, success: `${noun} refusée` },
];
const Summary = ({ rows }) => (
  <dl className="rounded-2xl bg-white border border-line p-6 grid sm:grid-cols-2 gap-4 text-sm">
    {rows
      .filter(([, value]) => value)
      .map(([label, value]) => (
        <div key={label} className={String(value).length > 80 ? "sm:col-span-2" : ""}>
          <dt className="font-ui text-xs font-bold uppercase tracking-wider text-muted">{label}</dt>
          <dd className="mt-1 whitespace-pre-line">{value}</dd>
        </div>
      ))}
  </dl>
);

export const startups = {
  key: "startups",
  endpoint: "/startups/",
  titleOf: (item) => item.name,
  publicUrl: (item) => `/startups/${item.slug}`,
  listParams: { status: "pending" },
  filters: [{ name: "status", label: "Tous les statuts", options: SUBMISSION_STATUSES }],
  columns: [col("Nom", (item) => item.name), col("Pays", (item) => item.country_name), col("Secteur", (item) => item.sector_name), statusCol],
  emptyText: "Aucune startup en attente de validation.",
  detail: (item) => <Summary rows={[["Accroche", item.tagline], ["Fondateurs", item.founders], ["Ville", item.city], ["Site web", item.website], ["Contact", item.contact_email], ["Présentation", item.description], ["Produit", item.product]]} />,
  fields: [
    { name: "is_verified", label: "Startup vérifiée", type: "checkbox" },
    { name: "is_featured", label: "Mettre en avant", type: "checkbox" },
  ],
  actions: reviewActions("Fiche"),
};

export const events = {
  key: "events",
  endpoint: "/events/",
  titleOf: (item) => item.name,
  publicUrl: (item) => `/evenements/${item.slug}`,
  listParams: { status: "pending" },
  filters: [{ name: "status", label: "Tous les statuts", options: SUBMISSION_STATUSES }],
  columns: [col("Nom", (item) => item.name), col("Date", (item) => formatDate(item.starts_at)), col("Lieu", (item) => (item.is_online ? "En ligne" : item.city)), statusCol],
  emptyText: "Aucun événement en attente de validation.",
  detail: (item) => <Summary rows={[["Organisateur", item.organizer], ["Type", item.kind_name], ["Début", formatDateTime(item.starts_at)], ["Fin", formatDateTime(item.ends_at)], ["Lieu", item.is_online ? "En ligne" : [item.venue, item.city, item.country_name].filter(Boolean).join(", ")], ["Inscription", item.registration_url], ["Description", item.description]]} />,
  fields: [{ name: "is_featured", label: "Mettre en avant", type: "checkbox" }],
  actions: reviewActions("Fiche"),
};

export const creators = {
  key: "creators",
  endpoint: "/creators/",
  titleOf: (item) => item.name,
  publicUrl: (item) => `/createurs/${item.slug}`,
  listParams: { status: "pending" },
  filters: [{ name: "status", label: "Tous les statuts", options: SUBMISSION_STATUSES }],
  columns: [col("Nom", (item) => item.name), col("Domaine", (item) => item.field_name), col("Pays", (item) => item.country_name), statusCol],
  emptyText: "Aucun profil en attente de validation.",
  detail: (item) => <Summary rows={[["Accroche", item.headline], ["Compétences", item.skills?.join(", ")], ["Portfolio", item.portfolio_url], ["Biographie", item.bio], ["Réalisations", item.achievements]]} />,
  fields: [{ name: "is_featured", label: "Mettre en avant", type: "checkbox" }],
  actions: reviewActions("Fiche"),
};

const AD_STATUSES = [
  { value: "draft", label: "Brouillon" },
  { value: "pending", label: "En attente" },
  { value: "approved", label: "Validée" },
  { value: "paused", label: "En pause" },
  { value: "rejected", label: "Refusée" },
];

export const campaigns = {
  key: "campaigns",
  endpoint: "/promotions/",
  lookup: "id",
  newLabel: "Nouvelle campagne",
  canCreate: true,
  canDelete: (item) => item.status !== "approved",
  titleOf: (item) => item.name,
  filters: [{ name: "status", label: "Tous les statuts", options: AD_STATUSES }, { name: "placement", label: "Tous les emplacements", choices: "ad_placements" }],
  columns: [col("Campagne", (item) => item.name), col("Annonceur", (item) => item.advertiser), statusCol, col("Période", (item) => `${formatDate(item.starts_on)} → ${formatDate(item.ends_on)}`), col("Affichages", (item) => formatCount(item.impressions)), col("Clics", (item) => `${formatCount(item.clicks)} (${item.ctr} %)`)],
  detail: (item) => (
    <div className="grid grid-cols-3 gap-4">
      {[["Affichages", formatCount(item.impressions)], ["Clics", formatCount(item.clicks)], ["Taux de clic", `${item.ctr} %`]].map(([label, value]) => (
        <div key={label} className="rounded-2xl bg-white border border-line p-4">
          <p className="text-xs font-ui font-bold uppercase tracking-wider text-muted">{label}</p>
          <p className="font-display text-2xl font-bold mt-1 tabular-nums">{value}</p>
        </div>
      ))}
      <p className="col-span-3 text-xs text-muted">Une campagne n'est diffusée qu'une fois validée, entre ses dates. Modifier le visuel ou le lien d'une campagne validée la renvoie en validation.</p>
    </div>
  ),
  fields: [
    { name: "name", label: "Nom interne", required: true },
    { name: "advertiser", label: "Annonceur", type: "select", optionsFrom: { endpoint: "/partners/", params: { scope: "manage" } }, initial: (item) => item?.advertiser ?? "", required: true },
    { name: "format", label: "Format", type: "select", choices: "ad_formats", required: true },
    { name: "placement", label: "Emplacement", type: "select", choices: "ad_placements", required: true },
    { name: "headline", label: "Accroche" },
    { name: "target_url", label: "URL de destination", type: "url", required: true },
    { name: "image", label: "Visuel", type: "file", accept: IMAGE },
    { name: "video_url", label: "Lien vidéo (format vidéo)", type: "url" },
    { name: "starts_on", label: "Début", type: "date", required: true },
    { name: "ends_on", label: "Fin", type: "date", required: true },
    { name: "budget", label: "Budget indicatif (FCFA)", type: "number" },
  ],
  actions: [
    { label: "Soumettre à validation", path: "submit", when: (item) => ["draft", "rejected"].includes(item.status), success: "Campagne soumise" },
    { label: "Valider", path: "approve", primary: true, when: (item) => ["pending", "paused"].includes(item.status), success: "Campagne validée" },
    { label: "Refuser", path: "reject", danger: true, when: (item) => item.status === "pending", confirm: () => "Refuser cette campagne ?", success: "Campagne refusée" },
    { label: "Mettre en pause", path: "pause", when: (item) => item.status === "approved", success: "Campagne en pause" },
  ],
};

export const partners = {
  key: "partners",
  endpoint: "/partners/",
  newLabel: "Nouveau partenaire",
  canCreate: true,
  canDelete: () => true,
  titleOf: (item) => item.name,
  columns: [col("Nom", (item) => item.name), col("Public", (item) => (item.is_public ? "Oui" : "Non")), col("Contact", (item) => item.contact_email || "—")],
  fields: [
    { name: "name", label: "Nom", required: true },
    { name: "website", label: "Site web", type: "url" },
    { name: "logo", label: "Logo", type: "file", accept: IMAGE },
    { name: "position", label: "Ordre d'affichage", type: "number" },
    { name: "contact_name", label: "Contact (interne)" },
    { name: "contact_email", label: "Email du contact (interne)", type: "email" },
    { name: "description", label: "Description", type: "textarea", rows: 3 },
    { name: "is_public", label: "Afficher sur le site", type: "checkbox" },
  ],
};

const INBOX_STATUSES = [
  { value: "new", label: "Nouveau" },
  { value: "in_progress", label: "En cours" },
  { value: "closed", label: "Traité" },
];
const inbox = (key, endpoint, kinds, extraRows) => ({
  key,
  endpoint,
  lookup: "id",
  titleOf: (item) => item.subject || item.company || item.name,
  filters: [{ name: "status", label: "Tous les statuts", options: INBOX_STATUSES }, { name: "kind", label: "Tous les types", choices: kinds }],
  columns: [col("De", (item) => item.name), col("Objet", (item) => item.subject || item.company || "—"), statusCol, col("Reçu", (item) => formatDate(item.created_at))],
  emptyText: "Aucune demande.",
  detail: (item) => (
    <Summary
      rows={[
        ["Nom", item.name],
        ["Email", <a key="mail" href={`mailto:${item.email}`} className="text-brand underline">{item.email}</a>],
        ["Téléphone", item.phone],
        ["Organisation", item.company],
        ...extraRows(item),
        ["Message", item.message],
      ]}
    />
  ),
  fields: [
    { name: "status", label: "Statut", type: "select", options: INBOX_STATUSES, required: true },
    { name: "internal_note", label: "Note interne", type: "textarea", rows: 3 },
  ],
});
export const contactRequests = inbox("contact-requests", "/contact/", "contact_kinds", (item) => [["Objet", item.subject]]);
export const partnershipRequests = inbox("partnership-requests", "/partnerships/requests/", "partnership_kinds", (item) => [["Budget", item.budget]]);

export const newsletterCampaigns = {
  key: "newsletter-campaigns",
  endpoint: "/newsletter/campaigns/",
  lookup: "id",
  newLabel: "Nouvelle campagne",
  canCreate: true,
  search: false,
  canEdit: (item) => !item || item.status === "draft",
  canDelete: (item) => item.status === "draft",
  lockedText: "Cette campagne est envoyée : elle ne peut plus être modifiée.",
  titleOf: (item) => item.subject,
  columns: [col("Objet", (item) => item.subject), statusCol, col("Envois", (item) => (item.recipient_count ? `${item.sent_count} / ${item.recipient_count}${item.failed_count ? ` · ${item.failed_count} échec(s)` : ""}` : "—")), col("Créée", (item) => formatDate(item.created_at))],
  fields: [
    { name: "subject", label: "Objet de l'email", required: true, wide: true },
    { name: "body", label: "Contenu", type: "textarea", rows: 14, required: true, hint: "Texte brut. Le lien de désabonnement est ajouté automatiquement." },
  ],
  actions: [
    { label: "Envoyer aux abonnés confirmés", path: "send", primary: true, when: (item) => item.status === "draft", confirm: () => "Envoyer cette campagne à tous les abonnés confirmés ? Cette action est définitive.", success: "Envoi lancé" },
  ],
};

export const subscribers = {
  key: "subscribers",
  endpoint: "/newsletter/subscribers/",
  lookup: "id",
  openable: false,
  filters: [{ name: "status", label: "Tous les statuts", options: [{ value: "confirmed", label: "Confirmés" }, { value: "pending", label: "En attente" }, { value: "unsubscribed", label: "Désabonnés" }] }],
  columns: [col("Email", (item) => item.email), statusCol, col("Origine", (item) => item.source || "—"), col("Inscription", (item) => formatDate(item.created_at))],
  emptyText: "Aucun abonné pour le moment.",
};

export const users = {
  key: "users",
  endpoint: "/users/",
  lookup: "id",
  titleOf: (item) => [item.first_name, item.last_name].filter(Boolean).join(" ") || item.email,
  filters: [{ name: "role", label: "Tous les rôles", choices: "roles" }],
  columns: [col("Membre", (item) => [item.first_name, item.last_name].filter(Boolean).join(" ") || item.email), col("Email", (item) => item.email), col("Rôle", (item, choices) => labelOf(choices?.roles, item.role)), col("Actif", (item) => (item.is_active ? "Oui" : "Non")), col("Dernière connexion", (item) => (item.last_login ? formatDate(item.last_login) : "Jamais"))],
  detail: (item) => <Summary rows={[["Email", item.email], ["Inscrit le", formatDate(item.date_joined)], ["Dernière connexion", item.last_login ? formatDateTime(item.last_login) : "Jamais"]]} />,
  fields: [
    { name: "role", label: "Rôle", type: "select", choices: "roles", required: true, hint: "Seul un super administrateur peut attribuer les rôles d'administration." },
    { name: "is_active", label: "Compte actif", type: "checkbox" },
  ],
};

export const categories = {
  key: "categories",
  endpoint: "/categories/",
  newLabel: "Nouvelle rubrique",
  canCreate: true,
  canDelete: () => true,
  titleOf: (item) => item.name,
  columns: [col("Rubrique", (item) => item.name), col("Ordre", (item) => item.position), col("Active", (item) => (item.is_active ? "Oui" : "Non"))],
  fields: [
    { name: "name", label: "Nom", required: true },
    { name: "position", label: "Ordre", type: "number" },
    { name: "description", label: "Description", type: "textarea", rows: 3 },
    { name: "is_active", label: "Active", type: "checkbox" },
  ],
};

export const tags = {
  key: "tags",
  endpoint: "/tags/",
  newLabel: "Nouveau mot-clé",
  canCreate: true,
  canDelete: () => true,
  titleOf: (item) => item.name,
  columns: [col("Mot-clé", (item) => item.name), col("Identifiant", (item) => item.slug)],
  fields: [{ name: "name", label: "Nom", required: true }],
};

export const authors = {
  key: "authors",
  endpoint: "/authors/",
  newLabel: "Nouvel auteur",
  canCreate: true,
  titleOf: (item) => item.name,
  columns: [col("Nom", (item) => item.name), col("Fonction", (item) => item.job_title || "—")],
  fields: [
    { name: "name", label: "Nom", required: true },
    { name: "job_title", label: "Fonction" },
    { name: "avatar", label: "Photo", type: "file", accept: IMAGE },
    { name: "website", label: "Site web", type: "url" },
    { name: "linkedin", label: "LinkedIn", type: "url" },
    { name: "bio", label: "Biographie", type: "textarea", rows: 3 },
  ],
};
