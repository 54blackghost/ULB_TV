/* Champs de formulaire : libellé, aide et message d'erreur reliés pour l'accessibilité. */
import { useId, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { getErrorMessage, getFieldErrors } from "@/lib/api";

const INPUT =
  "w-full rounded-xl border border-line bg-white px-4 py-2.5 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/20 aria-invalid:border-red-500";

function FieldShell({ id, label, hint, error, required, children }) {
  return (
    <div>
      <label htmlFor={id} className="block font-ui text-sm font-semibold mb-1.5">
        {label}
        {required && (
          <span className="text-live" aria-hidden="true">
            {" "}
            *
          </span>
        )}
      </label>
      {children}
      {hint && !error && (
        <p id={`${id}-hint`} className="text-xs text-muted mt-1.5">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="text-xs text-red-600 mt-1.5">
          {error}
        </p>
      )}
    </div>
  );
}

function describedBy(id, hint, error) {
  return error ? `${id}-error` : hint ? `${id}-hint` : undefined;
}

export function Field({ label, name, hint, error, required, as = "input", options = [], className, ...props }) {
  const id = useId();
  const common = {
    id,
    name,
    required,
    "aria-invalid": Boolean(error) || undefined,
    "aria-describedby": describedBy(id, hint, error),
    ...props,
  };
  let control;
  if (as === "textarea") control = <textarea rows={5} className={`${INPUT} resize-y ${className ?? ""}`} {...common} />;
  else if (as === "select")
    control = (
      <select className={`${INPUT} ${className ?? ""}`} {...common}>
        {!required && <option value="">—</option>}
        {required && <option value="">Choisir…</option>}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    );
  else if (props.type === "file")
    control = (
      <input
        className="block w-full text-sm file:mr-4 file:rounded-full file:border-0 file:bg-mist file:px-4 file:py-2 file:font-ui file:font-semibold file:text-ink hover:file:bg-line"
        {...common}
      />
    );
  else control = <input className={`${INPUT} ${className ?? ""}`} {...common} />;
  return (
    <FieldShell id={id} label={label} hint={hint} error={error} required={required}>
      {control}
    </FieldShell>
  );
}

export function Checkbox({ label, name, ...props }) {
  return (
    <label className="flex items-start gap-3 text-sm cursor-pointer">
      <input type="checkbox" name={name} className="mt-0.5 h-4 w-4 accent-brand" {...props} />
      <span>{label}</span>
    </label>
  );
}

/** Champ piège : caché aux humains, rempli par les robots (voir backend InboxSerializer). */
export function Honeypot() {
  return (
    <div aria-hidden="true" className="absolute -left-[9999px]" tabIndex={-1}>
      <label>
        Ne pas remplir
        <input type="text" name="website" tabIndex={-1} autoComplete="off" />
      </label>
    </div>
  );
}

/**
 * Envoi d'un formulaire à l'API : renvoie l'état, les erreurs par champ et le message global.
 * `submit(values)` doit renvoyer une promesse axios.
 */
export function useFormSubmit(submit, { onSuccess } = {}) {
  const [fieldErrors, setFieldErrors] = useState({});
  const mutation = useMutation({
    mutationFn: submit,
    onMutate: () => setFieldErrors({}),
    onSuccess,
    onError: (error) => setFieldErrors(getFieldErrors(error)),
  });
  const errors = fieldErrors;
  const generalError = mutation.isError
    ? errors.non_field_errors || errors.detail || (Object.keys(errors).length ? "Corrigez les champs signalés." : getErrorMessage(mutation.error))
    : null;
  return { ...mutation, errors, generalError };
}

/** Valeurs d'un formulaire HTML, fichiers vides exclus, cases à cocher en booléens. */
export function formValues(form) {
  const values = {};
  for (const element of form.elements) {
    if (!element.name || element.disabled) continue;
    if (element.type === "checkbox") values[element.name] = element.checked;
    else if (element.type === "file") {
      if (element.files[0]) values[element.name] = element.files[0];
    } else values[element.name] = element.value.trim();
  }
  return values;
}
