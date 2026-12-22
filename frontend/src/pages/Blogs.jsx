import Seo from "@/components/common/Seo";
import { PageHeader } from "@/components/common/ui";
import { ArticleCard } from "@/components/content/cards";
import { FilterChips, PAGE_SIZE, PagedGrid, SearchBox, useUrlFilters } from "@/components/content/listing";
import { useList } from "@/hooks/useApi";

/** Magazine. `category` fixe une rubrique (page Actualités). */
export default function Blogs({ category }) {
  const { filters, page, setFilter } = useUrlFilters(["category"]);
  const categories = useList("categories", "/categories/", { page_size: 50 });
  const params = { ...filters, page, page_size: PAGE_SIZE, ...(category && { category }) };
  const articles = useList("articles", "/articles/", params);
  const isNews = Boolean(category);

  return (
    <>
      <Seo
        title={isNews ? "Actualités tech" : "Le magazine"}
        description="Articles, analyses et enquêtes sur la tech, les startups et l'innovation en Afrique."
      />
      <PageHeader
        eyebrow={isNews ? "Actualités" : "Le magazine"}
        title={isNews ? "L'actualité de la tech africaine" : "Analyses, enquêtes et portraits"}
        text="Startups, intelligence artificielle, cybersécurité, entrepreneuriat : la rédaction décrypte l'innovation sur le continent."
      />
      <div className="container-page py-10">
        <div className="flex flex-col gap-4 mb-10">
          <SearchBox key={filters.search} value={filters.search} onSearch={(value) => setFilter("search", value)} placeholder="Rechercher un article" />
          {!isNews && categories.data && (
            <FilterChips
              value={filters.category}
              onChange={(value) => setFilter("category", value)}
              options={(categories.data.results ?? categories.data).map((item) => ({ value: item.slug, label: item.name }))}
            />
          )}
        </div>
        <PagedGrid
          query={articles}
          page={page}
          onPage={(value) => setFilter("page", String(value))}
          render={(article) => <ArticleCard key={article.id} article={article} />}
        />
      </div>
    </>
  );
}
