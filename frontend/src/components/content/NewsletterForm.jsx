import { useState } from "react";
import { useFormSubmit } from "@/components/common/form";
import { Button } from "@/components/common/ui";
import { api } from "@/lib/api";

export default function NewsletterForm({ source = "site", dark = false }) {
  const [done, setDone] = useState(null);
  const { mutate, isPending, errors, generalError } = useFormSubmit(
    (email) => api.post("/newsletter/subscribe/", { email, source }),
    { onSuccess: ({ data }) => setDone(data.detail) },
  );

  if (done) {
    return (
      <p role="status" className={`text-sm rounded-xl px-4 py-3 ${dark ? "bg-white/10 text-white" : "bg-emerald-50 text-emerald-800"}`}>
        {done}
      </p>
    );
  }

  const error = errors.email || generalError;
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        mutate(new FormData(event.currentTarget).get("email").trim());
      }}
      noValidate
    >
      <div className="flex gap-2">
        <label htmlFor={`newsletter-${source}`} className="sr-only">
          Adresse email
        </label>
        <input
          id={`newsletter-${source}`}
          type="email"
          name="email"
          required
          autoComplete="email"
          placeholder="votre@email.com"
          aria-invalid={Boolean(error) || undefined}
          className={`min-w-0 flex-1 rounded-full px-4 py-2.5 text-sm outline-none border ${
            dark ? "bg-white/10 border-white/20 text-white placeholder:text-white/50 focus:border-sky" : "bg-white border-line focus:border-brand"
          }`}
        />
        <Button type="submit" loading={isPending}>
          S'abonner
        </Button>
      </div>
      {error && (
        <p role="alert" className={`text-xs mt-2 ${dark ? "text-red-300" : "text-red-600"}`}>
          {error}
        </p>
      )}
      <p className={`text-xs mt-2 ${dark ? "text-white/50" : "text-muted"}`}>
        Un email de confirmation vous sera envoyé. Désabonnement en un clic.
      </p>
    </form>
  );
}
