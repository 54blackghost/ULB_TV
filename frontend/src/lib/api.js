import axios from "axios";

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || "http://127.0.0.1:8000/api/v1",
  timeout: 15000,
});

/** Message lisible à partir d'une erreur de l'API ou du réseau. */
export function getErrorMessage(error) {
  if (error?.response) {
    return error.response.data?.error?.message || "Le serveur a rencontré une erreur.";
  }
  return "Impossible de joindre ULB TV. Vérifiez votre connexion puis réessayez.";
}
