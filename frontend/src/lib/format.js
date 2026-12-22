const dateFormatter = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long" });
const shortDate = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });
const dateTimeFormatter = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short" });
const numberFormatter = new Intl.NumberFormat("fr-FR", { notation: "compact" });

export const formatDate = (value) => (value ? dateFormatter.format(new Date(value)) : "");
export const formatShortDate = (value) => (value ? shortDate.format(new Date(value)) : "");
export const formatDateTime = (value) => (value ? dateTimeFormatter.format(new Date(value)) : "");
export const formatCount = (value) => numberFormatter.format(value ?? 0);

export function formatDuration(seconds) {
  if (!seconds) return "";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.round((seconds % 3600) / 60);
  return hours ? `${hours} h ${String(minutes).padStart(2, "0")}` : `${minutes} min`;
}

export function timeAgo(value) {
  const seconds = Math.round((Date.now() - new Date(value)) / 1000);
  const steps = [
    [60, "seconde"],
    [3600, "minute", 60],
    [86400, "heure", 3600],
    [2592000, "jour", 86400],
  ];
  if (seconds < 60) return "à l'instant";
  for (const [limit, unit, size] of steps.slice(1)) {
    if (seconds < limit) {
      const count = Math.floor(seconds / size);
      return `il y a ${count} ${unit}${count > 1 ? "s" : ""}`;
    }
  }
  return formatDate(value);
}

/** Libellés des valeurs renvoyées par l'API. */
export const LABELS = {
  level: { beginner: "Débutant", intermediate: "Intermédiaire", advanced: "Avancé" },
  topic: {
    ai: "Intelligence artificielle",
    programming: "Programmation",
    web: "Développement web",
    security: "Cybersécurité",
    entrepreneurship: "Entrepreneuriat",
    marketing: "Marketing digital",
    tools: "Outils numériques",
    productivity: "Productivité",
  },
  resourceKind: { tutorial: "Tutoriel", guide: "Guide pratique", video: "Vidéo", download: "Téléchargement" },
  videoFormat: {
    interview: "Interview",
    report: "Reportage",
    documentary: "Documentaire",
    show: "Émission",
    tutorial: "Tutoriel",
  },
  submission: { pending: "En attente de validation", approved: "En ligne", rejected: "Refusée" },
};
