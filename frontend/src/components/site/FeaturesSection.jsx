import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useArticles } from "../../hooks/useArticles";
import { getErrorMessage } from "../../lib/api";
import BlurCircle from "../ui/BlurCircle";
import BlogCard from "./BlogCard";
import Loading from "./Loading";
import StateMessage from "./StateMessage";

/** Dernières publications, sur la page d'accueil. */
const FeaturesSection = () => {
  const { data, isPending, isError, error, refetch } = useArticles({ page_size: 4 });

  return (
    <section className="relative px-6 md:px-16 lg:px-24 xl:px-44 overflow-hidden">
      <div className="relative flex items-center justify-between pt-20 pb-10">
        <BlurCircle top="0" right="-80px" />
        <h2 className="font-medium text-2xl">Dernières publications</h2>
        <Link to="/blogs" className="group flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          Tout voir
          <ArrowRight className="group-hover:translate-x-0.5 transition w-4.5 h-4.5" />
        </Link>
      </div>

      {isPending && <Loading />}
      {isError && (
        <StateMessage
          title="Articles indisponibles"
          text={getErrorMessage(error)}
          actionLabel="Réessayer"
          onAction={refetch}
        />
      )}
      {data?.count === 0 && (
        <StateMessage title="Aucun article pour le moment" text="La rédaction prépare ses premières publications." />
      )}
      {data?.count > 0 && (
        <div className="grid sm:grid-cols-2 xl:grid-cols-4 gap-6">
          {data.results.map((blog) => (
            <BlogCard key={blog.id} blog={blog} />
          ))}
        </div>
      )}
    </section>
  );
};

export default FeaturesSection;
