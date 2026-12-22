import { useEffect, useRef } from "react";
import { useSearchParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import { CheckCircle2, XCircle } from "lucide-react";
import Seo from "@/components/common/Seo";
import { ButtonLink, PageHeader, Spinner } from "@/components/common/ui";
import NewsletterForm from "@/components/content/NewsletterForm";
import { api, getErrorMessage } from "@/lib/api";

export default function Newsletter() {
  return (
    <>
      <Seo title="Newsletter" description="Recevez chaque semaine l'essentiel de la tech africaine." />
      <PageHeader eyebrow="Newsletter" title="L'essentiel de la tech africaine, chaque semaine" text="Articles, vidéos, podcasts et événements sélectionnés par la rédaction. Gratuit, sans spam, désabonnement en un clic." />
      <div className="container-page max-w-xl py-16">
        <div className="rounded-3xl bg-white border border-line p-8">
          <h2 className="text-xl font-bold mb-4">Je m'abonne</h2>
          <NewsletterForm source="newsletter_page" />
        </div>
      </div>
    </>
  );
}

/** Lien reçu par email : confirme ou désabonne grâce au jeton signé. */
function TokenAction({ endpoint, title, pendingText }) {
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token");
  const action = useMutation({ mutationFn: () => api.post(endpoint, { token }) });
  const started = useRef(false);

  useEffect(() => {
    // Une seule requête, même en double rendu de développement.
    if (token && !started.current) {
      started.current = true;
      action.mutate();
    }
  }, [token, action]);

  const failed = !token || action.isError;
  return (
    <>
      <Seo title={title} noIndex />
      <div className="container-page max-w-xl py-20 text-center">
        {action.isPending && token ? (
          <>
            <Spinner label={pendingText} />
            <p className="text-muted">{pendingText}</p>
          </>
        ) : (
          <>
            {failed ? <XCircle className="w-12 h-12 text-live mx-auto" aria-hidden="true" /> : <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" aria-hidden="true" />}
            <h1 className="text-3xl font-bold mt-6">{title}</h1>
            <p className="text-muted mt-3" role={failed ? "alert" : "status"}>
              {!token ? "Ce lien est incomplet." : failed ? getErrorMessage(action.error) : action.data?.data.detail}
            </p>
            <ButtonLink to="/" className="mt-8">
              Retour à l'accueil
            </ButtonLink>
          </>
        )}
      </div>
    </>
  );
}

export function NewsletterConfirm() {
  return <TokenAction endpoint="/newsletter/confirm/" title="Confirmation d'inscription" pendingText="Confirmation en cours…" />;
}

export function NewsletterUnsubscribe() {
  return <TokenAction endpoint="/newsletter/unsubscribe/" title="Désabonnement" pendingText="Désabonnement en cours…" />;
}
