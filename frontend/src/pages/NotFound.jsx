import Seo from "@/components/common/Seo";
import { ButtonLink } from "@/components/common/ui";

export default function NotFound() {
  return (
    <>
      <Seo title="Page introuvable" noIndex />
      <div className="container-page py-24 text-center">
        <p className="font-display text-7xl font-bold text-brand">404</p>
        <h1 className="text-3xl font-bold mt-4">Cette page n'existe pas</h1>
        <p className="text-muted mt-3">Elle a peut-être été déplacée ou supprimée.</p>
        <div className="flex flex-wrap justify-center gap-3 mt-8">
          <ButtonLink to="/">Retour à l'accueil</ButtonLink>
          <ButtonLink to="/recherche" variant="secondary">
            Rechercher
          </ButtonLink>
        </div>
      </div>
    </>
  );
}
