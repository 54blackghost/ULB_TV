/* Formulaire public envoyé à la boîte de réception de l'équipe (contact, partenariats). */
import { useState } from "react";
import { Link } from "react-router-dom";
import { Field, Honeypot, formValues, useFormSubmit } from "@/components/common/form";
import { Button, Notice } from "@/components/common/ui";
import { api } from "@/lib/api";

export default function InboxForm({ endpoint, kinds, defaultKind, extraFields, successText }) {
  const [sent, setSent] = useState(false);
  const { mutate, isPending, errors, generalError } = useFormSubmit((values) => api.post(endpoint, values), {
    onSuccess: () => setSent(true),
  });

  if (sent) {
    return (
      <Notice>
        <p className="font-semibold">Message envoyé.</p>
        <p className="mt-1">{successText}</p>
        <button type="button" onClick={() => setSent(false)} className="underline mt-2 cursor-pointer">
          Envoyer un autre message
        </button>
      </Notice>
    );
  }

  return (
    <form
      noValidate
      className="relative space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        mutate(formValues(event.currentTarget));
      }}
    >
      <Honeypot />
      {generalError && <Notice tone="error">{generalError}</Notice>}
      <Field label="Objet de la demande" name="kind" as="select" required options={kinds} defaultValue={defaultKind} key={defaultKind} error={errors.kind} />
      <div className="grid sm:grid-cols-2 gap-5">
        <Field label="Nom complet" name="name" required maxLength={120} autoComplete="name" error={errors.name} />
        <Field label="Email" name="email" type="email" required autoComplete="email" error={errors.email} />
        <Field label="Téléphone" name="phone" type="tel" autoComplete="tel" error={errors.phone} />
        <Field label="Entreprise ou organisation" name="company" maxLength={150} autoComplete="organization" error={errors.company} />
      </div>
      {extraFields?.(errors)}
      <Field label="Message" name="message" as="textarea" required rows={6} error={errors.message} />
      <p className="text-xs text-muted">
        Vos coordonnées servent uniquement à répondre à votre demande. Voir notre{" "}
        <Link to="/confidentialite" className="underline">politique de confidentialité</Link>
        .
      </p>
      <Button type="submit" size="lg" loading={isPending}>
        Envoyer
      </Button>
    </form>
  );
}
