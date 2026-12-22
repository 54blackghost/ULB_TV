/* Connexion, inscription et réinitialisation du mot de passe. */
import { useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Field, formValues, useFormSubmit } from "@/components/common/form";
import Seo from "@/components/common/Seo";
import { Button, Notice } from "@/components/common/ui";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";

/** Destination après connexion : uniquement une adresse interne au site. */
function useNext() {
  const [searchParams] = useSearchParams();
  const next = searchParams.get("next") ?? "";
  return next.startsWith("/") && !next.startsWith("//") ? next : "/profil";
}

function AuthCard({ title, text, children, footer }) {
  return (
    <div className="container-page py-16 flex justify-center">
      <Seo title={title} noIndex />
      <div className="w-full max-w-md">
        <h1 className="text-3xl font-bold text-center">{title}</h1>
        {text && <p className="text-muted text-center mt-2">{text}</p>}
        <div className="rounded-3xl bg-white border border-line p-8 mt-8">{children}</div>
        {footer && <p className="text-sm text-center text-muted mt-6">{footer}</p>}
      </div>
    </div>
  );
}

export function Login() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const next = useNext();
  const { mutate, isPending, errors, generalError } = useFormSubmit(({ email, password }) => login(email, password), {
    onSuccess: () => navigate(next, { replace: true }),
  });
  if (isAuthenticated) return <Navigate to={next} replace />;

  return (
    <AuthCard
      title="Connexion"
      text="Retrouvez vos lectures, commentaires et propositions."
      footer={
        <>
          Pas encore de compte ?{" "}
          <Link to={`/inscription?next=${encodeURIComponent(next)}`} className="font-semibold text-brand">
            Créer un compte
          </Link>
        </>
      }
    >
      <form
        noValidate
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          mutate(formValues(event.currentTarget));
        }}
      >
        {generalError && <Notice tone="error">{generalError}</Notice>}
        <Field label="Email" name="email" type="email" required autoComplete="email" error={errors.email} />
        <Field label="Mot de passe" name="password" type="password" required autoComplete="current-password" error={errors.password} />
        <div className="text-right">
          <Link to="/mot-de-passe/oublie" className="text-sm text-brand font-semibold">
            Mot de passe oublié ?
          </Link>
        </div>
        <Button type="submit" size="lg" className="w-full" loading={isPending}>
          Se connecter
        </Button>
      </form>
    </AuthCard>
  );
}

export function Register() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const next = useNext();
  const { mutate, isPending, errors, generalError } = useFormSubmit(
    async (values) => {
      await api.post("/auth/register/", values);
      return login(values.email, values.password);
    },
    { onSuccess: () => navigate(next, { replace: true }) },
  );
  if (isAuthenticated) return <Navigate to={next} replace />;

  return (
    <AuthCard
      title="Créer un compte"
      text="Commentez, sauvegardez vos lectures et proposez vos projets."
      footer={
        <>
          Déjà membre ?{" "}
          <Link to={`/connexion?next=${encodeURIComponent(next)}`} className="font-semibold text-brand">
            Se connecter
          </Link>
        </>
      }
    >
      <form
        noValidate
        className="space-y-5"
        onSubmit={(event) => {
          event.preventDefault();
          mutate(formValues(event.currentTarget));
        }}
      >
        {generalError && <Notice tone="error">{generalError}</Notice>}
        <div className="grid grid-cols-2 gap-4">
          <Field label="Prénom" name="first_name" required autoComplete="given-name" error={errors.first_name} />
          <Field label="Nom" name="last_name" required autoComplete="family-name" error={errors.last_name} />
        </div>
        <Field label="Email" name="email" type="email" required autoComplete="email" error={errors.email} />
        <Field
          label="Mot de passe"
          name="password"
          type="password"
          required
          autoComplete="new-password"
          hint="Au moins 8 caractères, pas uniquement des chiffres."
          error={errors.password}
        />
        <p className="text-xs text-muted">
          En créant un compte, vous acceptez notre{" "}
          <Link to="/confidentialite" className="underline">
            politique de confidentialité
          </Link>
          .
        </p>
        <Button type="submit" size="lg" className="w-full" loading={isPending}>
          Créer mon compte
        </Button>
      </form>
    </AuthCard>
  );
}

export function ForgotPassword() {
  const [done, setDone] = useState(null);
  const { mutate, isPending, errors, generalError } = useFormSubmit((values) => api.post("/auth/password/reset/", values), {
    onSuccess: ({ data }) => setDone(data.detail),
  });
  return (
    <AuthCard title="Mot de passe oublié" text="Recevez un lien pour choisir un nouveau mot de passe." footer={<Link to="/connexion" className="font-semibold text-brand">Retour à la connexion</Link>}>
      {done ? (
        <Notice>{done}</Notice>
      ) : (
        <form
          noValidate
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            mutate(formValues(event.currentTarget));
          }}
        >
          {generalError && <Notice tone="error">{generalError}</Notice>}
          <Field label="Email du compte" name="email" type="email" required autoComplete="email" error={errors.email} />
          <Button type="submit" size="lg" className="w-full" loading={isPending}>
            Envoyer le lien
          </Button>
        </form>
      )}
    </AuthCard>
  );
}

export function ResetPassword() {
  const [searchParams] = useSearchParams();
  const uid = searchParams.get("uid");
  const token = searchParams.get("token");
  const [done, setDone] = useState(false);
  const { mutate, isPending, errors, generalError } = useFormSubmit((values) => api.post("/auth/password/reset/confirm/", { uid, token, ...values }), {
    onSuccess: () => setDone(true),
  });
  const linkError = errors.token || errors.uid;

  return (
    <AuthCard title="Nouveau mot de passe">
      {!uid || !token ? (
        <Notice tone="error">
          Ce lien est incomplet. <Link to="/mot-de-passe/oublie" className="underline">Demander un nouveau lien</Link>
        </Notice>
      ) : done ? (
        <Notice>
          Votre mot de passe a été modifié.{" "}
          <Link to="/connexion" className="underline font-semibold">
            Se connecter
          </Link>
        </Notice>
      ) : (
        <form
          noValidate
          className="space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            mutate(formValues(event.currentTarget));
          }}
        >
          {linkError ? (
            <Notice tone="error">
              {linkError} <Link to="/mot-de-passe/oublie" className="underline">Demander un nouveau lien</Link>
            </Notice>
          ) : (
            generalError && <Notice tone="error">{generalError}</Notice>
          )}
          <Field label="Nouveau mot de passe" name="password" type="password" required autoComplete="new-password" error={errors.password} />
          <Button type="submit" size="lg" className="w-full" loading={isPending}>
            Enregistrer
          </Button>
        </form>
      )}
    </AuthCard>
  );
}
