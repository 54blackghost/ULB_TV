import axios from "axios";

const REFRESH_KEY = "ulbtv.refresh";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api/v1",
  timeout: 20000,
});

/*
 * Jetons : l'accès (15 min) reste en mémoire ; le jeton de rafraîchissement
 * (7 jours, renouvelé à chaque usage et révocable côté serveur) est gardé dans
 * le navigateur pour rester connecté après un rechargement.
 */
let accessToken = null;
let refreshing = null;
let onSessionLost = () => {};

export const tokens = {
  get refresh() {
    return localStorage.getItem(REFRESH_KEY);
  },
  set({ access, refresh }) {
    accessToken = access ?? null;
    if (refresh) localStorage.setItem(REFRESH_KEY, refresh);
  },
  clear() {
    accessToken = null;
    localStorage.removeItem(REFRESH_KEY);
  },
  onSessionLost(callback) {
    onSessionLost = callback;
  },
};

/** Obtient un nouveau jeton d'accès ; une seule requête même si plusieurs appels échouent ensemble. */
export function refreshAccess() {
  const refresh = tokens.refresh;
  if (!refresh) return Promise.reject(new Error("Aucune session"));
  refreshing ??= axios
    .post(`${api.defaults.baseURL}/auth/token/refresh/`, { refresh })
    .then(({ data }) => {
      tokens.set(data);
      return data.access;
    })
    .catch((error) => {
      tokens.clear();
      onSessionLost();
      throw error;
    })
    .finally(() => {
      refreshing = null;
    });
  return refreshing;
}

api.interceptors.request.use((config) => {
  if (accessToken) config.headers.Authorization = `Bearer ${accessToken}`;
  return config;
});

api.interceptors.response.use(undefined, async (error) => {
  const { config, response } = error;
  const expired = response?.status === 401 && tokens.refresh && !config._retried;
  if (!expired) throw error;
  config._retried = true;
  const access = await refreshAccess();
  config.headers.Authorization = `Bearer ${access}`;
  return api(config);
});

/** Message lisible à partir d'une erreur de l'API ou du réseau. */
export function getErrorMessage(error) {
  if (error?.response) {
    if (error.response.status === 429) return "Trop de tentatives. Patientez un peu avant de réessayer.";
    return error.response.data?.error?.message || "Le serveur a rencontré une erreur.";
  }
  return "Impossible de joindre ULB TV. Vérifiez votre connexion puis réessayez.";
}

/** Erreurs par champ d'un formulaire : { email: "message" }. */
export function getFieldErrors(error) {
  const fields = error?.response?.data?.error?.fields || {};
  return Object.fromEntries(
    Object.entries(fields).map(([name, messages]) => [name, [].concat(messages).join(" ")]),
  );
}

/** Convertit un objet en FormData (fichiers, listes) en ignorant les valeurs vides. */
export function toFormData(values) {
  const form = new FormData();
  for (const [key, value] of Object.entries(values)) {
    if (value === undefined || value === null || value === "") continue;
    if (Array.isArray(value)) value.forEach((item) => form.append(key, item));
    else form.append(key, value);
  }
  return form;
}
