const SITE = "ULB TV";
const DEFAULT_DESCRIPTION =
  "ULB TV, la voix de la tech africaine : actualités, startups, intelligence artificielle, podcasts, vidéos et événements.";

/**
 * Titre et métadonnées de la page. React 19 place ces balises dans <head>.
 * Une seule instance par page.
 */
export default function Seo({ title, description = DEFAULT_DESCRIPTION, image, type = "website", noIndex = false }) {
  const fullTitle = title ? `${title} | ${SITE}` : `${SITE} — La voix de la tech africaine`;
  return (
    <>
      <title>{fullTitle}</title>
      <meta name="description" content={description} />
      <meta property="og:title" content={fullTitle} />
      <meta property="og:description" content={description} />
      <meta property="og:type" content={type} />
      {image && <meta property="og:image" content={image} />}
      {image && <meta name="twitter:image" content={image} />}
      {noIndex && <meta name="robots" content="noindex" />}
    </>
  );
}
