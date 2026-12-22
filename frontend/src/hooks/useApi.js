import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";

const fetcher =
  (path, params) =>
  async ({ signal }) =>
    (await api.get(path, { params, signal })).data;

/** Liste (paginée ou non). `key` identifie la ressource dans le cache, ex. "videos". */
export const useList = (key, path, params = {}, options = {}) =>
  useQuery({
    queryKey: [key, "list", path, params],
    queryFn: fetcher(path, params),
    placeholderData: keepPreviousData,
    ...options,
  });

export const useDetail = (key, path, options = {}) =>
  useQuery({ queryKey: [key, "detail", path], queryFn: fetcher(path), ...options });

/** Listes de choix (pays, secteurs, niveaux...) servies par l'API. */
export const useChoices = () =>
  useQuery({ queryKey: ["choices"], queryFn: fetcher("/choices/"), staleTime: Infinity });

export const useSiteSettings = () =>
  useQuery({ queryKey: ["settings"], queryFn: fetcher("/settings/"), staleTime: 30 * 60 * 1000 });

/** Libellé d'une valeur de liste de choix. */
export function labelOf(choices, value) {
  return choices?.find((choice) => choice.value === value)?.label ?? value;
}
