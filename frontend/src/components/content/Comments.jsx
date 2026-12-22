/* Commentaires d'un article : fil, réponses (un niveau), j'aime, signalement, suppression. */
import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Flag, Heart, MessageCircle, Trash2 } from "lucide-react";
import { toast } from "react-hot-toast";
import { useFormSubmit } from "@/components/common/form";
import { Button, Notice } from "@/components/common/ui";
import { useAuth } from "@/context/AuthContext";
import { useChoices } from "@/hooks/useApi";
import { api, getErrorMessage } from "@/lib/api";
import { timeAgo } from "@/lib/format";

function CommentForm({ article, parent, onDone, autoFocus }) {
  const queryClient = useQueryClient();
  const [body, setBody] = useState("");
  const { mutate, isPending, errors, generalError } = useFormSubmit(
    (text) => api.post("/comments/", { article, body: text, parent: parent ?? null }),
    {
      onSuccess: ({ data }) => {
        setBody("");
        queryClient.invalidateQueries({ queryKey: ["comments", article] });
        toast.success(data.status === "pending" ? "Merci ! Votre commentaire sera publié après vérification." : "Commentaire publié");
        onDone?.();
      },
    },
  );
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (body.trim()) mutate(body.trim());
      }}
    >
      <label htmlFor={`comment-${parent ?? "root"}`} className="sr-only">
        {parent ? "Votre réponse" : "Votre commentaire"}
      </label>
      <textarea
        id={`comment-${parent ?? "root"}`}
        value={body}
        onChange={(event) => setBody(event.target.value)}
        rows={parent ? 2 : 3}
        maxLength={2000}
        autoFocus={autoFocus}
        placeholder={parent ? "Votre réponse…" : "Partagez votre avis…"}
        className="w-full rounded-xl border border-line bg-white px-4 py-3 text-sm outline-none focus:border-brand resize-y"
      />
      {(errors.body || generalError) && <p className="text-xs text-red-600 mt-1">{errors.body || generalError}</p>}
      <div className="flex justify-end gap-2 mt-2">
        {onDone && (
          <Button variant="ghost" size="sm" onClick={onDone}>
            Annuler
          </Button>
        )}
        <Button type="submit" size="sm" loading={isPending} disabled={!body.trim()}>
          Publier
        </Button>
      </div>
    </form>
  );
}

function ReportForm({ comment, onDone }) {
  const { data: choices } = useChoices();
  const report = useMutation({
    mutationFn: (values) => api.post(`/comments/${comment.id}/report/`, values),
    onSuccess: () => {
      toast.success("Signalement envoyé à la modération");
      onDone();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });
  return (
    <form
      className="mt-3 rounded-xl bg-mist p-4 flex flex-wrap items-end gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        const form = new FormData(event.currentTarget);
        report.mutate({ reason: form.get("reason"), details: form.get("details") });
      }}
    >
      <label className="text-sm">
        <span className="block font-ui font-semibold mb-1">Motif</span>
        <select name="reason" required className="rounded-lg border border-line bg-white px-3 py-2">
          {(choices?.report_reasons ?? []).map((reason) => (
            <option key={reason.value} value={reason.value}>
              {reason.label}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm flex-1 min-w-48">
        <span className="block font-ui font-semibold mb-1">Précisions (facultatif)</span>
        <input name="details" maxLength={500} className="w-full rounded-lg border border-line bg-white px-3 py-2" />
      </label>
      <Button type="submit" size="sm" loading={report.isPending}>
        Signaler
      </Button>
      <Button variant="ghost" size="sm" onClick={onDone}>
        Annuler
      </Button>
    </form>
  );
}

function Comment({ comment, article, isReply }) {
  const { isAuthenticated } = useAuth();
  const queryClient = useQueryClient();
  const [replying, setReplying] = useState(false);
  const [reporting, setReporting] = useState(false);
  const refresh = () => queryClient.invalidateQueries({ queryKey: ["comments", article] });

  const like = useMutation({
    mutationFn: () => (comment.liked ? api.delete(`/comments/${comment.id}/like/`) : api.put(`/comments/${comment.id}/like/`)),
    onSuccess: refresh,
    onError: (error) => toast.error(getErrorMessage(error)),
  });
  const remove = useMutation({
    mutationFn: () => api.delete(`/comments/${comment.id}/`),
    onSuccess: () => {
      toast.success("Commentaire supprimé");
      refresh();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const removed = comment.status === "deleted" || comment.status === "hidden";
  return (
    <li className={isReply ? "pl-6 border-l-2 border-line" : ""}>
      <div className="flex gap-3">
        {comment.author.avatar ? (
          <img src={comment.author.avatar} alt="" className="w-9 h-9 rounded-full object-cover shrink-0" />
        ) : (
          <span className="w-9 h-9 rounded-full bg-navy text-white font-semibold flex items-center justify-center shrink-0" aria-hidden="true">
            {comment.author.name[0]}
          </span>
        )}
        <div className="flex-1 min-w-0">
          <p className="text-sm">
            <span className="font-semibold">{comment.author.name}</span>
            <span className="text-muted"> · {timeAgo(comment.created_at)}</span>
            {comment.status === "pending" && <span className="ml-2 text-xs text-amber-700">En attente de vérification</span>}
          </p>
          <p className={`mt-1 text-[15px] whitespace-pre-line break-words ${removed ? "italic text-muted" : ""}`}>{comment.body}</p>
          {!removed && (
            <div className="flex items-center gap-4 mt-2 text-xs font-ui font-semibold text-muted">
              <button
                type="button"
                disabled={!isAuthenticated || like.isPending}
                onClick={() => like.mutate()}
                aria-pressed={comment.liked}
                className={`inline-flex items-center gap-1 cursor-pointer disabled:cursor-default ${comment.liked ? "text-live" : "hover:text-ink"}`}
                title={isAuthenticated ? undefined : "Connectez-vous pour aimer"}
              >
                <Heart className={`w-3.5 h-3.5 ${comment.liked ? "fill-current" : ""}`} aria-hidden="true" /> {comment.like_count}
              </button>
              {isAuthenticated && !isReply && (
                <button type="button" onClick={() => setReplying(!replying)} className="inline-flex items-center gap-1 hover:text-ink cursor-pointer">
                  <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" /> Répondre
                </button>
              )}
              {isAuthenticated && !comment.is_mine && (
                <button type="button" onClick={() => setReporting(!reporting)} className="inline-flex items-center gap-1 hover:text-ink cursor-pointer">
                  <Flag className="w-3.5 h-3.5" aria-hidden="true" /> Signaler
                </button>
              )}
              {comment.is_mine && (
                <button
                  type="button"
                  onClick={() => window.confirm("Supprimer ce commentaire ?") && remove.mutate()}
                  className="inline-flex items-center gap-1 hover:text-live cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" /> Supprimer
                </button>
              )}
            </div>
          )}
          {reporting && <ReportForm comment={comment} onDone={() => setReporting(false)} />}
          {replying && (
            <div className="mt-3">
              <CommentForm article={article} parent={comment.id} onDone={() => setReplying(false)} autoFocus />
            </div>
          )}
        </div>
      </div>
      {comment.replies?.length > 0 && (
        <ul className="mt-4 space-y-4">
          {comment.replies.map((reply) => (
            <Comment key={reply.id} comment={reply} article={article} isReply />
          ))}
        </ul>
      )}
    </li>
  );
}

export default function Comments({ article }) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ["comments", article, page],
    queryFn: async () => (await api.get("/comments/", { params: { article, page } })).data,
  });
  const next = encodeURIComponent(location.pathname);

  return (
    <section id="commentaires" aria-labelledby="comments-title" className="mt-16">
      <h2 id="comments-title" className="text-2xl font-bold">
        Commentaires {query.data ? `(${query.data.count})` : ""}
      </h2>
      <div className="mt-6">
        {isAuthenticated ? (
          <CommentForm article={article} />
        ) : (
          <Notice tone="info">
            <Link to={`/connexion?next=${next}`} className="font-semibold underline">
              Connectez-vous
            </Link>{" "}
            ou{" "}
            <Link to="/inscription" className="font-semibold underline">
              créez un compte
            </Link>{" "}
            pour participer à la discussion.
          </Notice>
        )}
      </div>
      {query.isError && <p className="text-sm text-red-600 mt-6">{getErrorMessage(query.error)}</p>}
      {query.data && (
        <>
          {query.data.results.length === 0 ? (
            <p className="text-muted mt-6">Soyez le premier à réagir.</p>
          ) : (
            <ul className="mt-8 space-y-6">
              {query.data.results.map((comment) => (
                <Comment key={comment.id} comment={comment} article={article} />
              ))}
            </ul>
          )}
          {query.data.next && (
            <Button variant="secondary" className="mt-6" onClick={() => setPage(page + 1)}>
              Commentaires plus anciens
            </Button>
          )}
          {page > 1 && (
            <Button variant="ghost" className="mt-6 ml-2" onClick={() => setPage(page - 1)}>
              Plus récents
            </Button>
          )}
        </>
      )}
    </section>
  );
}
