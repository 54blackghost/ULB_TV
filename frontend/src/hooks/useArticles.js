import { keepPreviousData, useQuery } from "@tanstack/react-query";
import { api } from "../lib/api";

const get = (url, params) => async ({ signal }) => (await api.get(url, { params, signal })).data;

/** Liste paginée. Filtres : category, tag, author, featured, search, ordering, page. */
export const useArticles = (filters = {}) =>
  useQuery({
    queryKey: ["articles", "list", filters],
    queryFn: get("/articles/", filters),
    placeholderData: keepPreviousData,
  });

export const useArticle = (slug) =>
  useQuery({
    queryKey: ["articles", "detail", slug],
    queryFn: get(`/articles/${encodeURIComponent(slug)}/`),
  });

export const useRelatedArticles = (slug, enabled) =>
  useQuery({
    queryKey: ["articles", "related", slug],
    queryFn: get(`/articles/${encodeURIComponent(slug)}/related/`),
    enabled,
  });

export const useCategories = () =>
  useQuery({
    queryKey: ["categories"],
    queryFn: get("/categories/"),
    staleTime: 10 * 60 * 1000,
  });
