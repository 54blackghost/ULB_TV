/* Propositions de la communauté. Elles sont publiées après validation par l'équipe. */
import { useState } from "react";
import { Link } from "react-router-dom";
import { Checkbox, Field, formValues, useFormSubmit } from "@/components/common/form";
import Seo from "@/components/common/Seo";
import { Button, Notice, PageHeader } from "@/components/common/ui";
import { useChoices } from "@/hooks/useApi";
import { api, toFormData } from "@/lib/api";

function SubmitPage({ title, eyebrow, intro, endpoint, publicPath, prepare = (values) => values, children }) {
  const [created, setCreated] = useState(null);
  const { mutate, isPending, errors, generalError } = useFormSubmit((values) => api.post(endpoint, toFormData(prepare(values))), {
    onSuccess: ({ data }) => {
      setCreated(data);
      window.scrollTo(0, 0);
    },
  });

  return (
    <>
      <Seo title={title} noIndex />
      <PageHeader eyebrow={eyebrow} title={title} text={intro} />
      <div className="container-page max-w-3xl py-12">
        {created ? (
          <Notice>
            <p className="font-semibold">Merci, votre proposition a bien été envoyée.</p>
            <p className="mt-1">
              {created.status === "approved"
                ? "Elle est déjà en ligne."
                : "L'équipe ULB TV va la relire ; vous serez notifié dès qu'elle sera validée."}{" "}
              <Link to={`${publicPath}/${created.slug}`} className="underline font-semibold">
                Voir la fiche
              </Link>{" "}
              ·{" "}
              <Link to="/profil#propositions" className="underline font-semibold">
                Suivre mes propositions
              </Link>
            </p>
          </Notice>
        ) : (
          <form
            noValidate
            className="space-y-6 rounded-3xl bg-white border border-line p-6 md:p-10"
            onSubmit={(event) => {
              event.preventDefault();
              mutate(formValues(event.currentTarget));
            }}
          >
            {generalError && <Notice tone="error">{generalError}</Notice>}
            {children(errors)}
            <p className="text-xs text-muted">Les champs marqués * sont obligatoires. Les images doivent faire moins de 5 Mo (JPEG, PNG ou WebP).</p>
            <Button type="submit" size="lg" loading={isPending}>
              Envoyer ma proposition
            </Button>
          </form>
        )}
      </div>
    </>
  );
}

const Row = ({ children }) => <div className="grid sm:grid-cols-2 gap-6">{children}</div>;

export function SubmitStartup() {
  const { data: choices } = useChoices();
  return (
    <SubmitPage
      title="Proposer une startup"
      eyebrow="Startups"
      intro="Présentez votre startup à la communauté ULB TV. La fiche est publiée après vérification par la rédaction."
      endpoint="/startups/"
      publicPath="/startups"
    >
      {(errors) => (
        <>
          <Row>
            <Field label="Nom de la startup" name="name" required maxLength={120} error={errors.name} />
            <Field label="Secteur" name="sector" as="select" required options={choices?.startup_sectors} error={errors.sector} />
          </Row>
          <Field label="Accroche" name="tagline" required maxLength={180} hint="Une phrase qui résume ce que vous faites." error={errors.tagline} />
          <Field label="Présentation" name="description" as="textarea" required error={errors.description} />
          <Field label="Produit ou service" name="product" as="textarea" rows={3} error={errors.product} />
          <Row>
            <Field label="Pays" name="country" as="select" required options={choices?.countries} error={errors.country} />
            <Field label="Ville" name="city" maxLength={100} error={errors.city} />
          </Row>
          <Row>
            <Field label="Fondateurs" name="founders" required maxLength={255} hint="Noms séparés par des virgules." error={errors.founders} />
            <Field label="Année de création" name="founded_year" type="number" min={1990} max={new Date().getFullYear()} error={errors.founded_year} />
          </Row>
          <Row>
            <Field label="Logo" name="logo" type="file" accept="image/jpeg,image/png,image/webp" error={errors.logo} />
            <Field label="Image de couverture" name="cover" type="file" accept="image/jpeg,image/png,image/webp" error={errors.cover} />
          </Row>
          <Row>
            <Field label="Site web" name="website" type="url" placeholder="https://" error={errors.website} />
            <Field label="LinkedIn" name="linkedin" type="url" placeholder="https://" error={errors.linkedin} />
            <Field label="X (Twitter)" name="x_url" type="url" placeholder="https://" error={errors.x_url} />
            <Field label="Facebook" name="facebook" type="url" placeholder="https://" error={errors.facebook} />
          </Row>
          <Row>
            <Field label="Email de contact public" name="contact_email" type="email" error={errors.contact_email} />
            <Field label="Téléphone public" name="contact_phone" type="tel" error={errors.contact_phone} />
          </Row>
        </>
      )}
    </SubmitPage>
  );
}

export function SubmitEvent() {
  const { data: choices } = useChoices();
  const [online, setOnline] = useState(false);
  return (
    <SubmitPage
      title="Proposer un événement"
      eyebrow="Événements"
      intro="Conférence, hackathon, bootcamp ou meetup : ajoutez votre événement à l'agenda de la tech africaine."
      endpoint="/events/"
      publicPath="/evenements"
    >
      {(errors) => (
        <>
          <Row>
            <Field label="Nom de l'événement" name="name" required maxLength={180} error={errors.name} />
            <Field label="Type" name="kind" as="select" required options={choices?.event_kinds} error={errors.kind} />
          </Row>
          <Field label="Organisateur" name="organizer" required maxLength={150} error={errors.organizer} />
          <Row>
            <Field label="Début" name="starts_at" type="datetime-local" required error={errors.starts_at} />
            <Field label="Fin" name="ends_at" type="datetime-local" required error={errors.ends_at} />
          </Row>
          <Checkbox label="Événement en ligne" name="is_online" checked={online} onChange={(event) => setOnline(event.target.checked)} />
          {!online && (
            <Row>
              <Field label="Ville" name="city" required maxLength={100} error={errors.city} />
              <Field label="Pays" name="country" as="select" options={choices?.countries} error={errors.country} />
              <Field label="Lieu" name="venue" maxLength={200} hint="Salle, adresse..." error={errors.venue} />
            </Row>
          )}
          <Field label="Description" name="description" as="textarea" required error={errors.description} />
          <Row>
            <Field label="Lien d'inscription" name="registration_url" type="url" placeholder="https://" error={errors.registration_url} />
            <Field label="Affiche" name="poster" type="file" accept="image/jpeg,image/png,image/webp" error={errors.poster} />
          </Row>
        </>
      )}
    </SubmitPage>
  );
}

export function SubmitCreator() {
  const { data: choices } = useChoices();
  const toSkills = (values) => ({
    ...values,
    skills: (values.skills ?? "")
      .split(",")
      .map((skill) => skill.trim())
      .filter(Boolean),
  });
  return (
    <SubmitPage
      title="Créer mon profil de créateur"
      eyebrow="Créateurs"
      intro="Designers, développeurs, vidéastes, formateurs : présentez votre travail. Le profil est publié après validation."
      endpoint="/creators/"
      publicPath="/createurs"
      prepare={toSkills}
    >
      {(errors) => (
        <>
          <Row>
            <Field label="Nom public" name="name" required maxLength={120} error={errors.name} />
            <Field label="Domaine" name="field" as="select" required options={choices?.creator_fields} error={errors.field} />
          </Row>
          <Field label="Accroche" name="headline" required maxLength={160} hint="Ex. : Designer produit à Douala, spécialiste fintech." error={errors.headline} />
          <Row>
            <Field label="Pays" name="country" as="select" required options={choices?.countries} error={errors.country} />
            <Field label="Photo" name="photo" type="file" accept="image/jpeg,image/png,image/webp" error={errors.photo} />
          </Row>
          <Field label="Biographie" name="bio" as="textarea" required error={errors.bio} />
          <Field label="Compétences" name="skills" hint="Séparées par des virgules (20 au maximum)." error={errors.skills} />
          <Field label="Réalisations" name="achievements" as="textarea" rows={3} error={errors.achievements} />
          <Row>
            <Field label="Portfolio" name="portfolio_url" type="url" placeholder="https://" error={errors.portfolio_url} />
            <Field label="Site web" name="website" type="url" placeholder="https://" error={errors.website} />
            <Field label="LinkedIn" name="linkedin" type="url" placeholder="https://" error={errors.linkedin} />
            <Field label="GitHub" name="github" type="url" placeholder="https://" error={errors.github} />
            <Field label="X (Twitter)" name="x_url" type="url" placeholder="https://" error={errors.x_url} />
            <Field label="YouTube" name="youtube" type="url" placeholder="https://" error={errors.youtube} />
          </Row>
        </>
      )}
    </SubmitPage>
  );
}
