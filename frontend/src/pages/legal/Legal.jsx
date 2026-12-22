import Seo from "@/components/common/Seo";
import { Notice, PageHeader } from "@/components/common/ui";
import { useSiteSettings } from "@/hooks/useApi";

function LegalPage({ title, children }) {
  return (
    <>
      <Seo title={title} />
      <PageHeader title={title} />
      <div className="container-page max-w-3xl py-12 prose-ulb">{children}</div>
    </>
  );
}

function ContactLine() {
  const { data: settings } = useSiteSettings();
  if (!settings?.contact_email) return null;
  return (
    <p>
      Contact : <a href={`mailto:${settings.contact_email}`}>{settings.contact_email}</a>
      {settings.contact_phone && ` · ${settings.contact_phone}`}
    </p>
  );
}

export function LegalNotice() {
  return (
    <LegalPage title="Mentions légales">
      <h2>Éditeur du site</h2>
      <p>Le site ULB TV est édité par ULB TV, média africain de la technologie.</p>
      <ContactLine />
      {/* Ces informations dépendent de l'immatriculation de l'éditeur : elles ne sont pas inventées ici. */}
      <Notice tone="info">
        La forme juridique, le numéro d'immatriculation, l'adresse du siège, le nom du directeur de la publication et les
        coordonnées de l'hébergeur seront publiés ici prochainement.
      </Notice>
      <h2>Propriété intellectuelle</h2>
      <p>
        Les contenus publiés sur ULB TV (textes, vidéos, podcasts, visuels, logo) sont protégés. Toute reproduction sans
        autorisation écrite est interdite, sauf courte citation mentionnant la source.
      </p>
      <h2>Contenus de la communauté</h2>
      <p>
        Les commentaires et les fiches proposées (startups, événements, créateurs) engagent leurs auteurs. Ils sont modérés et
        peuvent être retirés s'ils ne respectent pas la loi ou les règles de la communauté. Tout membre peut signaler un
        commentaire.
      </p>
      <h2>Publicité et contenus sponsorisés</h2>
      <p>
        Les publicités sont validées par l'équipe avant diffusion et toujours signalées par la mention « Publicité ». Les
        contenus réalisés avec un partenaire portent la mention « Sponsorisé » et le nom du partenaire.
      </p>
    </LegalPage>
  );
}

export function Privacy() {
  return (
    <LegalPage title="Politique de confidentialité">
      <p>Cette page décrit les données que ULB TV traite, pourquoi, et comment exercer vos droits.</p>
      <h2>Données collectées</h2>
      <ul>
        <li>
          <strong>Compte membre</strong> : adresse email, nom, prénom, photo de profil facultative et mot de passe (stocké
          chiffré, jamais lisible).
        </li>
        <li>
          <strong>Newsletter</strong> : adresse email, avec double confirmation. Chaque email contient un lien de désabonnement.
        </li>
        <li>
          <strong>Formulaires de contact et de partenariat</strong> : les informations que vous saisissez, utilisées uniquement
          pour vous répondre.
        </li>
        <li>
          <strong>Commentaires, réactions et propositions</strong> : le contenu publié et le compte qui l'a publié.
        </li>
        <li>
          <strong>Mesure d'audience</strong> : le nombre de lectures de chaque contenu. Pour ne pas compter deux fois la même
          visite, l'adresse IP est conservée une heure au maximum, en mémoire temporaire, puis effacée. Aucun outil de suivi
          publicitaire tiers n'est utilisé.
        </li>
      </ul>
      <h2>Stockage dans votre navigateur</h2>
      <p>
        Lorsque vous êtes connecté, un jeton de session est conservé dans le stockage local de votre navigateur pour vous
        garder connecté ; il est supprimé à la déconnexion. Les vidéos YouTube sont intégrées en mode « confidentialité
        renforcée » (youtube-nocookie.com).
      </p>
      <h2>Partage</h2>
      <p>Vos données ne sont ni vendues ni louées. Les annonceurs ne reçoivent que des statistiques globales (affichages et clics).</p>
      <h2>Vos droits</h2>
      <p>
        Vous pouvez consulter et modifier vos informations depuis votre profil, vous désabonner de la newsletter à tout moment,
        et demander la suppression de votre compte en nous écrivant.
      </p>
      <ContactLine />
    </LegalPage>
  );
}
