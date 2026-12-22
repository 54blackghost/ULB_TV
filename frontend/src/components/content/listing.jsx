/* Briques des pages de liste : filtres gardés dans l'URL (partageables), recherche, pagination. */
import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Search, X } from "lucide-react";
import { Pagination } from "@/components/common/ui";
import { QueryState } from "@/components/content/media";

export const PAGE_SIZE = 12;

/** Lit et modifie les filtres de l'URL ; changer un filtre revient à la page 1. */
export function useUrlFilters(keys) {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = {};
  for (const key of [...keys, "search", "page"]) {
    const value = searchParams.get(key);
    if (value) filters[key] = value;
  }
  const setFilter = (key, value) => {
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      if (value) next.set(key, value);
      else next.delete(key);
      if (key !== "page") next.delete("page");
      return next;
    });
  };
  return { filters, page: Number(filters.page) || 1, setFilter };
}

export function SearchBox({ value = "", onSearch, placeholder = "Rechercher…" }) {
  const [text, setText] = useState(value);
  return (
    <form
      role="search"
      className="relative flex-1 min-w-56"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(text.trim());
      }}
    >
      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted" aria-hidden="true" />
      <label className="sr-only" htmlFor="list-search">
        {placeholder}
      </label>
      <input
        id="list-search"
        type="search"
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={placeholder}
        className="w-full rounded-full border border-line bg-white pl-10 pr-10 py-2.5 text-sm outline-none focus:border-brand"
      />
      {value && (
        <button
          type="button"
          onClick={() => {
            setText("");
            onSearch("");
          }}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-ink cursor-pointer"
          aria-label="Effacer la recherche"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </form>
  );
}

export function FilterSelect({ label, value = "", options = [], onChange }) {
  return (
    <label className="font-ui text-sm">
      <span className="sr-only">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="rounded-full border border-line bg-white px-4 py-2.5 outline-none focus:border-brand cursor-pointer"
      >
        <option value="">{label}</option>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

/** Filtres en pastilles (catégories, périodes...). */
export function FilterChips({ value = "", options, onChange, allLabel = "Tout" }) {
  const chip = (active) =>
    `rounded-full px-4 py-2 font-ui text-sm font-semibold transition cursor-pointer ${
      active ? "bg-navy text-white" : "bg-white border border-line text-ink hover:border-brand"
    }`;
  return (
    <div className="flex flex-wrap gap-2" role="group">
      {allLabel && (
        <button type="button" className={chip(!value)} aria-pressed={!value} onClick={() => onChange("")}>
          {allLabel}
        </button>
      )}
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          className={chip(value === option.value)}
          aria-pressed={value === option.value}
          onClick={() => onChange(option.value)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Grille paginée d'une requête de liste. */
export function PagedGrid({ query, page, onPage, className = "sm:grid-cols-2 lg:grid-cols-3", empty, render }) {
  return (
    <QueryState query={query} empty={empty}>
      {(items, data) => (
        <>
          <div className={`grid gap-6 ${className}`}>{items.map(render)}</div>
          <Pagination page={page} count={data.count} pageSize={PAGE_SIZE} onChange={onPage} />
        </>
      )}
    </QueryState>
  );
}
