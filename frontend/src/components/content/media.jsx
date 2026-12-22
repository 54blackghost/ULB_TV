/* Lecteurs, partage, Markdown, publicité, état des requêtes. */
import { useEffect, useRef } from "react";
import { toast } from "react-hot-toast";
import { Share2 } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { SkeletonGrid, Spinner, StateMessage } from "@/components/common/ui";
import { api, getErrorMessage } from "@/lib/api";

/** Lecteur fourni par l'API ({provider, url}) : YouTube et Vimeo en iframe, fichier en <video>. */
export function VideoPlayer({ player, title }) {
  if (!player) {
    return (
      <div className="aspect-video rounded-2xl bg-navy flex items-center justify-center text-white/70">
        Vidéo indisponible
      </div>
    );
  }
  if (player.provider === "file") {
    return <video src={player.url} controls preload="metadata" className="w-full aspect-video rounded-2xl bg-black" />;
  }
  return (
    <iframe
      src={player.url}
      title={title}
      className="w-full aspect-video rounded-2xl bg-black"
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
      referrerPolicy="strict-origin-when-cross-origin"
      allowFullScreen
      loading="lazy"
    />
  );
}

export function AudioPlayer({ src, title }) {
  if (!src) return null;
  return (
    <audio controls preload="none" src={src} className="w-full" aria-label={`Écouter ${title}`}>
      Votre navigateur ne peut pas lire cet audio.
    </audio>
  );
}

export function ShareButton({ title, text, className = "" }) {
  const share = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) await navigator.share({ title, text, url });
      else {
        await navigator.clipboard.writeText(url);
        toast.success("Lien copié");
      }
    } catch (error) {
      // AbortError : le lecteur a simplement fermé la fenêtre de partage.
      if (error.name !== "AbortError") toast.error("Le lien n'a pas pu être partagé.");
    }
  };
  return (
    <button type="button" onClick={share} className={`inline-flex items-center gap-1.5 cursor-pointer hover:text-brand ${className}`}>
      <Share2 className="w-4 h-4" aria-hidden="true" /> Partager
    </button>
  );
}

/** Compte une lecture côté API, une fois l'élément chargé. Un échec n'empêche pas la lecture. */
export function useTrackView(path) {
  useEffect(() => {
    if (path) api.post(path).catch(() => {});
  }, [path]);
}

/** Emplacement publicitaire : n'affiche rien s'il n'y a pas de campagne validée. */
export function AdSlot({ placement, className = "" }) {
  const { data: ad } = useQuery({
    queryKey: ["promotion", placement],
    queryFn: async () => (await api.get("/promotions/serve/", { params: { placement } })).data || null,
    staleTime: 5 * 60 * 1000,
  });
  const counted = useRef(null);

  useEffect(() => {
    if (ad && counted.current !== ad.id) {
      counted.current = ad.id;
      api.post(`/promotions/${ad.id}/impression/`).catch(() => {});
    }
  }, [ad]);

  if (!ad) return null;
  const click = () => api.post(`/promotions/${ad.id}/click/`).catch(() => {});
  return (
    <aside aria-label="Publicité" className={`rounded-2xl bg-white border border-line p-3 ${className}`}>
      <p className="font-ui text-[11px] uppercase tracking-wider text-muted mb-2">Publicité · {ad.advertiser}</p>
      {ad.player ? (
        <VideoPlayer player={ad.player} title={ad.headline || ad.advertiser} />
      ) : (
        <a href={ad.target_url} target="_blank" rel="sponsored noopener noreferrer" onClick={click}>
          <img src={ad.image} alt={ad.headline || `Publicité ${ad.advertiser}`} className="w-full max-h-72 object-contain rounded-xl bg-mist" />
        </a>
      )}
      {ad.headline && (
        <a href={ad.target_url} target="_blank" rel="sponsored noopener noreferrer" onClick={click} className="block font-semibold mt-2 hover:text-brand">
          {ad.headline}
        </a>
      )}
    </aside>
  );
}

/** État d'une page de détail : chargement, introuvable ou erreur, sinon `children(data)`. */
export function DetailState({ query, backTo, backLabel, children }) {
  if (query.isPending) return <Spinner />;
  if (query.isError) {
    const missing = query.error.response?.status === 404;
    return (
      <div className="container-page py-16">
        <StateMessage
          title={missing ? "Page introuvable" : "Contenu indisponible"}
          text={missing ? "Ce contenu a peut-être été déplacé ou retiré." : getErrorMessage(query.error)}
          actionLabel={backLabel}
          actionTo={backTo}
        />
      </div>
    );
  }
  return children(query.data);
}

/**
 * Affiche le bon état d'une requête TanStack : chargement, erreur, vide ou contenu.
 * `children(items, data)` reçoit les éléments (paginés ou non).
 */
export function QueryState({ query, empty, skeleton, children }) {
  const { data, isPending, isError, error, refetch, isPlaceholderData } = query;
  // `null` est une valeur voulue (ne rien afficher) ; seule l'absence de valeur prend le défaut.
  if (isPending) return skeleton === undefined ? <SkeletonGrid /> : skeleton;
  if (isError) {
    return <StateMessage title="Contenu indisponible" text={getErrorMessage(error)} actionLabel="Réessayer" onAction={refetch} />;
  }
  const items = Array.isArray(data) ? data : data.results;
  if (!items.length) return empty === undefined ? <StateMessage title="Rien à afficher pour le moment" /> : empty;
  return (
    <div aria-busy={isPlaceholderData} className={isPlaceholderData ? "opacity-60 transition-opacity" : "transition-opacity"}>
      {children(items, data)}
    </div>
  );
}
