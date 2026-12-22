import { Link, useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell } from "lucide-react";
import { toast } from "react-hot-toast";
import { Field, formValues, useFormSubmit } from "@/components/common/form";
import Seo from "@/components/common/Seo";
import { Badge, Button, ButtonLink, Notice } from "@/components/common/ui";
import { ArticleCard } from "@/components/content/cards";
import { QueryState } from "@/components/content/media";
import { useAuth } from "@/context/AuthContext";
import { api, getErrorMessage, toFormData } from "@/lib/api";
import { LABELS, formatDate, timeAgo } from "@/lib/format";

function Card({ id, title, children, action }) {
  return (
    <section id={id} className="rounded-3xl bg-white border border-line p-6 md:p-8 scroll-mt-24">
      <div className="flex items-center justify-between gap-4 mb-6">
        <h2 className="text-xl font-bold">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function InfoForm({ user, onSaved }) {
  const { mutate, isPending, errors, generalError } = useFormSubmit((values) => api.patch("/auth/me/", toFormData(values)), {
    onSuccess: () => {
      onSaved();
      toast.success("Profil mis à jour");
    },
  });
  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        mutate(formValues(event.currentTarget));
      }}
    >
      {generalError && <Notice tone="error">{generalError}</Notice>}
      <div className="flex items-center gap-4">
        {user.avatar ? (
          <img src={user.avatar} alt="" className="w-16 h-16 rounded-full object-cover" />
        ) : (
          <span className="w-16 h-16 rounded-full bg-navy text-white text-2xl font-semibold flex items-center justify-center" aria-hidden="true">
            {(user.first_name || user.email)[0].toUpperCase()}
          </span>
        )}
        <div className="flex-1">
          <Field label="Photo de profil" name="avatar" type="file" accept="image/jpeg,image/png,image/webp" error={errors.avatar} />
        </div>
      </div>
      <div className="grid sm:grid-cols-2 gap-5">
        <Field label="Prénom" name="first_name" defaultValue={user.first_name} required error={errors.first_name} />
        <Field label="Nom" name="last_name" defaultValue={user.last_name} required error={errors.last_name} />
      </div>
      <Field label="Email" name="email_display" value={user.email} disabled hint="L'adresse email ne peut pas être modifiée." />
      <Button type="submit" loading={isPending}>
        Enregistrer
      </Button>
    </form>
  );
}

function PasswordForm() {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const { mutate, isPending, errors, generalError } = useFormSubmit((values) => api.post("/auth/password/", values), {
    onSuccess: async () => {
      // Le serveur révoque toutes les sessions : on se reconnecte avec le nouveau mot de passe.
      toast.success("Mot de passe modifié. Reconnectez-vous.");
      await logout().catch(() => {});
      navigate("/connexion?next=/profil");
    },
  });
  return (
    <form
      noValidate
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        mutate(formValues(event.currentTarget));
      }}
    >
      {generalError && <Notice tone="error">{generalError}</Notice>}
      <Field label="Mot de passe actuel" name="current_password" type="password" required autoComplete="current-password" error={errors.current_password} />
      <Field label="Nouveau mot de passe" name="password" type="password" required autoComplete="new-password" error={errors.password} />
      <p className="text-xs text-muted">Toutes vos sessions seront déconnectées.</p>
      <Button type="submit" loading={isPending}>
        Changer le mot de passe
      </Button>
    </form>
  );
}

function Submissions() {
  const fetchMine = (path) => async () => (await api.get(path, { params: { mine: 1, page_size: 50 } })).data.results;
  const startups = useQuery({ queryKey: ["mine", "startups"], queryFn: fetchMine("/startups/") });
  const events = useQuery({ queryKey: ["mine", "events"], queryFn: fetchMine("/events/") });
  const creators = useQuery({ queryKey: ["mine", "creators"], queryFn: fetchMine("/creators/") });
  const rows = [
    ...(startups.data ?? []).map((item) => ({ ...item, type: "Startup", to: `/startups/${item.slug}`, title: item.name })),
    ...(events.data ?? []).map((item) => ({ ...item, type: "Événement", to: `/evenements/${item.slug}`, title: item.name })),
    ...(creators.data ?? []).map((item) => ({ ...item, type: "Profil créateur", to: `/createurs/${item.slug}`, title: item.name })),
  ];
  const loading = startups.isPending || events.isPending || creators.isPending;
  const tone = { approved: "success", pending: "warning", rejected: "danger" };

  if (loading) return <p className="text-muted text-sm">Chargement…</p>;
  if (!rows.length) {
    return (
      <div className="text-sm text-muted">
        <p>Vous n'avez encore rien proposé.</p>
        <div className="flex flex-wrap gap-2 mt-4">
          <ButtonLink to="/startups/proposer" size="sm" variant="secondary">
            Proposer une startup
          </ButtonLink>
          <ButtonLink to="/evenements/proposer" size="sm" variant="secondary">
            Proposer un événement
          </ButtonLink>
          <ButtonLink to="/createurs/proposer" size="sm" variant="secondary">
            Créer mon profil créateur
          </ButtonLink>
        </div>
      </div>
    );
  }
  return (
    <ul className="divide-y divide-line">
      {rows.map((row) => (
        <li key={`${row.type}-${row.id}`} className="py-3 flex flex-wrap items-center gap-3">
          <span className="text-xs font-ui font-bold uppercase text-muted w-32">{row.type}</span>
          <Link to={row.to} className="flex-1 font-semibold hover:text-brand">
            {row.title}
          </Link>
          {row.status && <Badge tone={tone[row.status]}>{LABELS.submission[row.status]}</Badge>}
        </li>
      ))}
    </ul>
  );
}

function Notifications() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: ["notifications", "list"],
    queryFn: async () => (await api.get("/notifications/", { params: { page_size: 20 } })).data,
  });
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["notifications"] });
  const readAll = useMutation({ mutationFn: () => api.post("/notifications/read-all/"), onSuccess: refresh, onError: (error) => toast.error(getErrorMessage(error)) });
  const read = useMutation({ mutationFn: (id) => api.post(`/notifications/${id}/read/`), onSuccess: refresh });
  const hasUnread = query.data?.results.some((item) => !item.read_at);

  return (
    <Card
      id="notifications"
      title="Notifications"
      action={
        hasUnread && (
          <Button variant="ghost" size="sm" loading={readAll.isPending} onClick={() => readAll.mutate()}>
            Tout marquer comme lu
          </Button>
        )
      }
    >
      <QueryState query={query} empty={<p className="text-sm text-muted">Aucune notification pour le moment.</p>} skeleton={<p className="text-sm text-muted">Chargement…</p>}>
        {(items) => (
          <ul className="divide-y divide-line">
            {items.map((item) => (
              <li key={item.id} className="py-3 flex items-start gap-3">
                <Bell className={`w-4 h-4 mt-1 shrink-0 ${item.read_at ? "text-line" : "text-brand"}`} aria-hidden="true" />
                <div className="flex-1">
                  {item.url ? (
                    <Link to={item.url} onClick={() => !item.read_at && read.mutate(item.id)} className={`hover:text-brand ${item.read_at ? "" : "font-semibold"}`}>
                      {item.message}
                    </Link>
                  ) : (
                    <p className={item.read_at ? "" : "font-semibold"}>{item.message}</p>
                  )}
                  <p className="text-xs text-muted mt-0.5">{timeAgo(item.created_at)}</p>
                </div>
                {!item.read_at && (
                  <button type="button" onClick={() => read.mutate(item.id)} className="text-xs font-ui font-semibold text-muted hover:text-ink cursor-pointer">
                    Marquer comme lu
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </QueryState>
    </Card>
  );
}

export default function Profile() {
  const { user, logout, reloadUser } = useAuth();
  const navigate = useNavigate();
  const saved = useQuery({ queryKey: ["saved"], queryFn: async () => (await api.get("/articles/saved/")).data });

  return (
    <>
      <Seo title="Mon profil" noIndex />
      <header className="bg-navy text-white">
        <div className="container-page py-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-ui text-sm font-semibold text-sky">{user.role_label}</p>
            <h1 className="text-3xl md:text-4xl font-bold mt-1">
              {user.first_name ? `Bonjour ${user.first_name}` : "Mon profil"}
            </h1>
            <p className="text-white/60 text-sm mt-1">Membre depuis le {formatDate(user.date_joined)}</p>
          </div>
          <div className="flex gap-3">
            {user.capabilities.length > 0 && (
              <ButtonLink to="/tableau-de-bord" variant="light" size="sm">
                Tableau de bord
              </ButtonLink>
            )}
            <Button
              variant="outlineLight"
              size="sm"
              onClick={async () => {
                await logout();
                navigate("/");
              }}
            >
              Se déconnecter
            </Button>
          </div>
        </div>
      </header>
      <div className="container-page py-10 grid lg:grid-cols-2 gap-8 items-start">
        <Card title="Mes informations">
          <InfoForm user={user} onSaved={reloadUser} />
        </Card>
        <Notifications />
        <Card id="propositions" title="Mes propositions">
          <Submissions />
        </Card>
        <Card title="Mot de passe">
          <PasswordForm />
        </Card>
        <div className="lg:col-span-2">
          <Card id="lectures" title="Lectures sauvegardées">
            <QueryState
              query={saved}
              skeleton={<p className="text-sm text-muted">Chargement…</p>}
              empty={
                <p className="text-sm text-muted">
                  Aucun article sauvegardé. Utilisez « Lire plus tard » sur un article du{" "}
                  <Link to="/blog" className="text-brand underline">
                    magazine
                  </Link>
                  .
                </p>
              }
            >
              {(items) => (
                <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {items.map((article) => (
                    <ArticleCard key={article.id} article={article} />
                  ))}
                </div>
              )}
            </QueryState>
          </Card>
        </div>
      </div>
    </>
  );
}
