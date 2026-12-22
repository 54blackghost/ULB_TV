/*
 * Gestion générique d'une ressource de l'API : liste filtrable, formulaire de création ou
 * de modification, actions de workflow. Chaque module la décrit par une configuration
 * (voir pages/dashboard/config.jsx) ; les droits restent vérifiés par le backend.
 */
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Plus } from "lucide-react";
import { toast } from "react-hot-toast";
import { Checkbox, Field } from "@/components/common/form";
import { Badge, Button, Notice, Pagination } from "@/components/common/ui";
import { QueryState } from "@/components/content/media";
import { FilterSelect, SearchBox } from "@/components/content/listing";
import { useAuth } from "@/context/AuthContext";
import { useChoices } from "@/hooks/useApi";
import { api, getErrorMessage, getFieldErrors } from "@/lib/api";

const PAGE_SIZE = 20;

export const STATUS = {
  draft: ["Brouillon", "default"],
  in_review: ["En relecture", "warning"],
  scheduled: ["Programmé", "brand"],
  published: ["Publié", "success"],
  archived: ["Archivé", "default"],
  pending: ["En attente", "warning"],
  approved: ["Validé", "success"],
  rejected: ["Refusé", "danger"],
  paused: ["En pause", "default"],
  new: ["Nouveau", "warning"],
  in_progress: ["En cours", "brand"],
  closed: ["Traité", "success"],
  sending: ["En cours d'envoi", "brand"],
  sent: ["Envoyée", "success"],
  confirmed: ["Confirmé", "success"],
  unsubscribed: ["Désabonné", "default"],
  scheduled_live: ["Programmé", "brand"],
  live: ["En direct", "danger"],
  ended: ["Terminé", "default"],
  cancelled: ["Annulé", "default"],
};

export function StatusBadge({ value }) {
  const [label, tone] = STATUS[value] ?? [value, "default"];
  return <Badge tone={tone}>{label}</Badge>;
}

/** Options d'une liste de sélection : liste de choix de l'API ou autre ressource. */
function useOptions(field, choices) {
  const source = field.optionsFrom;
  const query = useQuery({
    queryKey: ["options", source?.endpoint],
    queryFn: async () => (await api.get(source.endpoint, { params: { page_size: 50, ...source.params } })).data,
    enabled: Boolean(source),
    staleTime: 60 * 1000,
  });
  if (field.options) return field.options;
  if (field.choices) return choices?.[field.choices] ?? [];
  if (source) {
    const items = query.data?.results ?? query.data ?? [];
    return items.map((item) => ({ value: item[source.value ?? "slug"], label: item[source.label ?? "name"] }));
  }
  return [];
}

const toLocalInput = (value) => {
  if (!value) return "";
  const date = new Date(value);
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000);
  return local.toISOString().slice(0, 16);
};

/** Valeur initiale d'un champ à partir de l'élément lu dans l'API. */
function initialValue(field, item) {
  if (field.initial) return field.initial(item);
  const value = item?.[field.name];
  if (field.type === "datetime") return toLocalInput(value);
  if (field.relation && field.type === "multiselect") return (value ?? []).map((entry) => entry.slug);
  if (field.relation) return value?.slug ?? "";
  if (field.type === "list") return (value ?? []).join(", ");
  return value ?? "";
}

function FormField({ field, item, errors, choices }) {
  const options = useOptions(field, choices);
  const common = { label: field.label, name: field.name, required: field.required, hint: field.hint, error: errors[field.name] };
  const value = initialValue(field, item);
  if (field.type === "checkbox") return <Checkbox label={field.label} name={field.name} defaultChecked={Boolean(item?.[field.name])} />;
  if (field.type === "select") return <Field {...common} as="select" options={options} defaultValue={value} />;
  if (field.type === "multiselect") {
    return (
      <div>
        <label className="block font-ui text-sm font-semibold mb-1.5">
          {field.label}
          <select name={field.name} multiple defaultValue={value} className="mt-1.5 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm min-h-28">
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </label>
        <p className="text-xs text-muted mt-1">{errors[field.name] || "Ctrl (ou Cmd) + clic pour en choisir plusieurs."}</p>
      </div>
    );
  }
  if (field.type === "file") {
    const current = item?.[field.name];
    return (
      <div>
        <Field {...common} type="file" accept={field.accept} />
        {typeof current === "string" && current && (
          <a href={current} target="_blank" rel="noopener noreferrer" className="text-xs text-brand underline">
            Fichier actuel
          </a>
        )}
      </div>
    );
  }
  if (field.type === "textarea") return <Field {...common} as="textarea" rows={field.rows ?? 5} defaultValue={value} />;
  const inputType = { datetime: "datetime-local", list: "text" }[field.type] ?? field.type ?? "text";
  return <Field {...common} type={inputType} defaultValue={value} step={field.step} />;
}

/** Lit le formulaire selon la configuration : les champs vides effacent, sauf fichiers et nombres. */
function readForm(form, fields) {
  const data = new FormData();
  for (const field of fields) {
    const element = form.elements[field.name];
    if (!element) continue;
    if (field.type === "checkbox") data.append(field.name, element.checked ? "true" : "false");
    else if (field.type === "file") {
      if (element.files[0]) data.append(field.name, element.files[0]);
    } else if (field.type === "multiselect") {
      for (const option of element.selectedOptions) data.append(field.name, option.value);
    } else if (field.type === "list") {
      element.value
        .split(",")
        .map((entry) => entry.trim())
        .filter(Boolean)
        .forEach((entry) => data.append(field.name, entry));
    } else if (field.type === "datetime") {
      data.append(field.name, element.value ? new Date(element.value).toISOString() : "");
    } else if (field.type === "number") {
      if (element.value !== "") data.append(field.name, element.value);
    } else data.append(field.name, element.value.trim());
  }
  return data;
}

function ActionButton({ action, item, onDone, path }) {
  const [open, setOpen] = useState(false);
  const run = useMutation({
    mutationFn: (body) => api.post(`${path}${action.path}/`, body ?? {}),
    onSuccess: ({ data }) => {
      toast.success(action.success ?? "C'est fait");
      setOpen(false);
      onDone(data);
    },
    onError: (error) => toast.error(getFieldErrors(error)[action.input?.name] || getErrorMessage(error)),
  });
  if (action.input) {
    return open ? (
      <form
        className="w-full flex flex-wrap items-end gap-2 rounded-xl bg-mist p-3"
        onSubmit={(event) => {
          event.preventDefault();
          const raw = event.currentTarget.elements[action.input.name].value;
          const value = action.input.type === "datetime" && raw ? new Date(raw).toISOString() : raw;
          run.mutate(value ? { [action.input.name]: value } : {});
        }}
      >
        <label className="text-sm flex-1 min-w-48">
          <span className="block font-ui font-semibold mb-1">{action.input.label}</span>
          {action.input.type === "textarea" ? (
            <textarea name={action.input.name} rows={2} className="w-full rounded-lg border border-line bg-white px-3 py-2" />
          ) : (
            <input name={action.input.name} type={action.input.type === "datetime" ? "datetime-local" : "text"} required={action.input.required} className="w-full rounded-lg border border-line bg-white px-3 py-2" />
          )}
        </label>
        <Button type="submit" size="sm" variant={action.danger ? "danger" : "primary"} loading={run.isPending}>
          {action.label}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setOpen(false)}>
          Annuler
        </Button>
      </form>
    ) : (
      <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>
        {action.label}
      </Button>
    );
  }
  return (
    <Button
      size="sm"
      variant={action.danger ? "danger" : action.primary ? "primary" : "secondary"}
      loading={run.isPending}
      onClick={() => (!action.confirm || window.confirm(action.confirm(item))) && run.mutate()}
    >
      {action.label}
    </Button>
  );
}

function Editor({ config, lookup, onBack }) {
  const queryClient = useQueryClient();
  const { can } = useAuth();
  const { data: choices } = useChoices();
  const [errors, setErrors] = useState({});
  const isNew = lookup === null;
  const detailPath = isNew ? null : `${config.endpoint}${lookup}/`;
  const detail = useQuery({
    queryKey: [config.key, "manage-detail", lookup],
    queryFn: async () => (await api.get(detailPath, { params: config.detailParams })).data,
    enabled: !isNew,
  });
  const refresh = (data) => {
    if (data && detailPath) queryClient.setQueryData([config.key, "manage-detail", lookup], data);
    queryClient.invalidateQueries({ queryKey: [config.key] });
  };
  const save = useMutation({
    mutationFn: (body) => (isNew ? api.post(config.endpoint, body) : api.patch(detailPath, body)),
    onMutate: () => setErrors({}),
    onSuccess: ({ data }) => {
      toast.success(isNew ? "Créé" : "Enregistré");
      queryClient.invalidateQueries({ queryKey: [config.key] });
      if (isNew) onBack(data[config.lookup ?? "slug"]);
      else refresh(data);
    },
    onError: (error) => {
      setErrors(getFieldErrors(error));
      toast.error(getErrorMessage(error));
    },
  });
  const remove = useMutation({
    mutationFn: () => api.delete(detailPath),
    onSuccess: () => {
      toast.success("Supprimé");
      queryClient.invalidateQueries({ queryKey: [config.key] });
      onBack();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  if (!isNew && detail.isPending) return <p className="text-muted">Chargement…</p>;
  if (!isNew && detail.isError) return <Notice tone="error">{getErrorMessage(detail.error)}</Notice>;
  const item = isNew ? null : detail.data;
  const fields = (config.fields ?? []).filter((field) => !field.capability || can(field.capability)).filter((field) => !field.onlyNew || isNew);
  const actions = isNew ? [] : (config.actions ?? []).filter((action) => (!action.capability || can(action.capability)) && (!action.when || action.when(item)));
  const editable = config.canEdit?.(item) ?? true;
  const generalError = errors.non_field_errors || errors.detail;

  return (
    <div>
      <button type="button" onClick={() => onBack()} className="inline-flex items-center gap-1.5 font-ui text-sm font-semibold text-muted hover:text-ink cursor-pointer">
        <ArrowLeft className="w-4 h-4" aria-hidden="true" /> Retour à la liste
      </button>
      <div className="flex flex-wrap items-center gap-3 mt-4">
        <h2 className="text-2xl font-bold">{isNew ? config.newLabel ?? "Nouveau" : config.titleOf?.(item) ?? item.title ?? item.name}</h2>
        {item?.status && <StatusBadge value={config.statusOf?.(item) ?? item.status} />}
        {item && config.publicUrl?.(item) && (
          <a href={config.publicUrl(item)} target="_blank" rel="noopener noreferrer" className="text-sm text-brand underline">
            Voir sur le site
          </a>
        )}
      </div>
      {actions.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-4">
          {actions.map((action) => (
            <ActionButton key={action.label} action={action} item={item} path={detailPath} onDone={refresh} />
          ))}
        </div>
      )}
      {item && config.detail && <div className="mt-6">{config.detail(item)}</div>}
      {fields.length > 0 && (
        <form
          noValidate
          className="mt-6 rounded-2xl bg-white border border-line p-6 space-y-5"
          onSubmit={(event) => {
            event.preventDefault();
            save.mutate(readForm(event.currentTarget, fields));
          }}
        >
          {!editable && <Notice tone="info">{config.lockedText ?? "Cet élément ne peut plus être modifié."}</Notice>}
          {generalError && <Notice tone="error">{generalError}</Notice>}
          <fieldset disabled={!editable} className="grid sm:grid-cols-2 gap-5">
            {fields.map((field) => (
              <div key={field.name} className={field.wide || ["textarea", "multiselect"].includes(field.type) ? "sm:col-span-2" : ""}>
                <FormField field={field} item={item} errors={errors} choices={choices} />
              </div>
            ))}
          </fieldset>
          {editable && (
            <div className="flex flex-wrap gap-3 pt-2">
              <Button type="submit" loading={save.isPending}>
                {isNew ? "Créer" : "Enregistrer"}
              </Button>
              {!isNew && config.canDelete?.(item) && (
                <Button variant="danger" loading={remove.isPending} onClick={() => window.confirm("Supprimer définitivement cet élément ?") && remove.mutate()}>
                  Supprimer
                </Button>
              )}
            </div>
          )}
        </form>
      )}
    </div>
  );
}

export default function ResourceManager({ config }) {
  const { data: choices } = useChoices();
  const [editing, setEditing] = useState(undefined); // undefined : liste ; null : création
  const [params, setParams] = useState({ page: 1, ...config.listParams });
  const lookupKey = config.lookup ?? "slug";
  const list = useQuery({
    queryKey: [config.key, "manage-list", params],
    queryFn: async () => (await api.get(config.listEndpoint ?? config.endpoint, { params: { scope: "manage", page_size: PAGE_SIZE, ...params } })).data,
    placeholderData: (previous) => previous,
  });
  const setFilter = (name, value) => setParams((current) => ({ ...current, page: 1, [name]: value || undefined }));

  if (editing !== undefined) {
    return <Editor key={editing ?? "new"} config={config} lookup={editing} onBack={(created) => setEditing(created ?? undefined)} />;
  }

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3 mb-6">
        {config.search !== false && <SearchBox key={params.search ?? ""} value={params.search} onSearch={(value) => setFilter("search", value)} placeholder="Rechercher" />}
        {(config.filters ?? []).map((filter) => (
          <FilterSelect
            key={filter.name}
            label={filter.label}
            value={params[filter.name]}
            options={filter.options ?? choices?.[filter.choices]}
            onChange={(value) => setFilter(filter.name, value)}
          />
        ))}
        {config.canCreate && (
          <Button className="ml-auto" onClick={() => setEditing(null)}>
            <Plus className="w-4 h-4" aria-hidden="true" /> {config.newLabel ?? "Nouveau"}
          </Button>
        )}
      </div>
      <QueryState query={list} empty={<p className="text-muted rounded-2xl bg-white border border-line p-8 text-center">{config.emptyText ?? "Rien pour le moment."}</p>} skeleton={<p className="text-muted">Chargement…</p>}>
        {(items, data) => (
          <>
            <div className="overflow-x-auto rounded-2xl bg-white border border-line">
              <table className="w-full text-sm">
                <thead className="bg-mist text-left">
                  <tr>
                    {config.columns.map((column) => (
                      <th key={column.label} scope="col" className="px-4 py-3 font-ui font-semibold text-muted whitespace-nowrap">
                        {column.label}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((item) => (
                    <tr key={item.id ?? item[lookupKey]} className="border-t border-line hover:bg-mist/60">
                      {config.columns.map((column, index) => (
                        <td key={column.label} className="px-4 py-3 align-top">
                          {index === 0 && config.openable !== false ? (
                            <button type="button" onClick={() => setEditing(item[lookupKey])} className="text-left font-semibold hover:text-brand cursor-pointer">
                              {column.render(item, choices)}
                            </button>
                          ) : (
                            column.render(item, choices)
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {data.count !== undefined && <Pagination page={params.page} count={data.count} pageSize={PAGE_SIZE} onChange={(page) => setParams((current) => ({ ...current, page }))} />}
          </>
        )}
      </QueryState>
    </div>
  );
}
