/* Composants d'interface de base, partagés par toutes les pages. */
import { Link } from "react-router-dom";
import { ArrowRight, Loader2 } from "lucide-react";

const VARIANTS = {
  primary: "bg-brand text-white hover:bg-brand-dark",
  secondary: "bg-white text-ink border border-line hover:border-brand hover:text-brand",
  ghost: "text-ink hover:bg-mist",
  light: "bg-white text-navy hover:bg-mist",
  outlineLight: "border border-white/30 text-white hover:bg-white/10",
  danger: "bg-live text-white hover:opacity-90",
};
const SIZES = { sm: "h-9 px-3.5 text-sm", md: "h-11 px-5 text-sm", lg: "h-12 px-6 text-base" };

export function buttonClass({ variant = "primary", size = "md", className = "" } = {}) {
  return `inline-flex items-center justify-center gap-2 rounded-full font-ui font-semibold transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer ${VARIANTS[variant]} ${SIZES[size]} ${className}`;
}

export function Button({ variant, size, className, loading, children, ...props }) {
  return (
    <button type="button" className={buttonClass({ variant, size, className })} disabled={loading || props.disabled} {...props}>
      {loading && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
      {children}
    </button>
  );
}

export function ButtonLink({ to, variant, size, className, children, ...props }) {
  const external = /^https?:/.test(to);
  const classes = buttonClass({ variant, size, className });
  if (external) {
    return (
      <a href={to} className={classes} target="_blank" rel="noopener noreferrer" {...props}>
        {children}
      </a>
    );
  }
  return (
    <Link to={to} className={classes} {...props}>
      {children}
    </Link>
  );
}

export function Badge({ children, tone = "default", className = "" }) {
  const tones = {
    default: "bg-mist text-muted",
    brand: "bg-brand/10 text-brand",
    live: "bg-live text-white",
    success: "bg-emerald-50 text-emerald-700",
    warning: "bg-amber-50 text-amber-700",
    danger: "bg-red-50 text-red-700",
    dark: "bg-white/10 text-white",
  };
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-ui font-semibold ${tones[tone]} ${className}`}>
      {children}
    </span>
  );
}

export function Spinner({ label = "Chargement" }) {
  return (
    <div role="status" className="flex justify-center py-20">
      <Loader2 className="w-8 h-8 animate-spin text-brand" aria-hidden="true" />
      <span className="sr-only">{label}</span>
    </div>
  );
}

export function SkeletonGrid({ count = 6, className = "sm:grid-cols-2 lg:grid-cols-3" }) {
  return (
    <div className={`grid gap-6 ${className}`} aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="rounded-2xl bg-white p-3">
          <div className="aspect-video rounded-xl bg-mist animate-pulse" />
          <div className="h-4 bg-mist rounded mt-4 w-3/4 animate-pulse" />
          <div className="h-4 bg-mist rounded mt-2 w-1/2 animate-pulse" />
        </div>
      ))}
    </div>
  );
}

/** État vide ou erreur, avec une action facultative. */
export function StateMessage({ title, text, actionLabel, onAction, actionTo }) {
  return (
    <div role="status" className="flex flex-col items-center text-center py-16 px-6 rounded-2xl bg-white border border-line">
      <h2 className="text-xl font-semibold">{title}</h2>
      {text && <p className="text-muted mt-2 max-w-md">{text}</p>}
      {onAction && (
        <Button className="mt-6" onClick={onAction}>
          {actionLabel}
        </Button>
      )}
      {actionTo && (
        <ButtonLink className="mt-6" to={actionTo}>
          {actionLabel}
        </ButtonLink>
      )}
    </div>
  );
}

export function PageHeader({ eyebrow, title, text, children }) {
  return (
    <header className="bg-navy text-white">
      <div className="container-page pt-12 pb-14 md:pt-16 md:pb-20">
        {eyebrow && <p className="font-ui text-sm font-semibold text-sky uppercase tracking-wider">{eyebrow}</p>}
        <h1 className="text-4xl md:text-5xl font-bold mt-3 max-w-3xl">{title}</h1>
        {text && <p className="text-lg text-white/70 mt-4 max-w-2xl">{text}</p>}
        {children}
      </div>
    </header>
  );
}

export function SectionHeader({ title, text, to, linkLabel = "Tout voir", dark = false }) {
  return (
    <div className="flex items-end justify-between gap-6 mb-8">
      <div>
        <h2 className={`text-2xl md:text-3xl font-bold ${dark ? "text-white" : ""}`}>{title}</h2>
        {text && <p className={`mt-2 max-w-2xl ${dark ? "text-white/70" : "text-muted"}`}>{text}</p>}
      </div>
      {to && (
        <Link
          to={to}
          className={`group shrink-0 inline-flex items-center gap-1.5 font-ui text-sm font-semibold ${dark ? "text-sky" : "text-brand"}`}
        >
          {linkLabel}
          <ArrowRight className="w-4 h-4 group-hover:translate-x-0.5 transition-transform" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}

export function Pagination({ page, count, pageSize, onChange }) {
  const pages = Math.ceil(count / pageSize);
  if (pages <= 1) return null;
  return (
    <nav aria-label="Pagination" className="flex items-center justify-center gap-4 mt-12 font-ui text-sm">
      <Button variant="secondary" size="sm" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        Précédent
      </Button>
      <span>
        Page {page} sur {pages}
      </span>
      <Button variant="secondary" size="sm" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Suivant
      </Button>
    </nav>
  );
}

export function Cover({ src, alt = "", className = "aspect-video", fallback = "Image indisponible" }) {
  if (src) return <img src={src} alt={alt} loading="lazy" className={`w-full object-cover bg-mist ${className}`} />;
  return (
    <div
      role="img"
      aria-label={alt || fallback}
      className={`w-full bg-linear-to-br from-navy to-brand flex items-center justify-center ${className}`}
    >
      <span className="font-display font-bold text-white/30 text-2xl">ULB TV</span>
    </div>
  );
}

/** Message de fin de formulaire (succès ou erreur globale). */
export function Notice({ tone = "success", children }) {
  const tones = {
    success: "bg-emerald-50 text-emerald-800 border-emerald-200",
    error: "bg-red-50 text-red-800 border-red-200",
    info: "bg-brand/5 text-navy border-brand/20",
  };
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-xl border px-4 py-3 text-sm ${tones[tone]}`}>
      {children}
    </div>
  );
}
