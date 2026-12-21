import { Link } from "react-router-dom";
import { Clock, Eye, Heart } from "lucide-react";
import { formatCount, formatDate } from "../../lib/format";

const BlogCard = ({ blog }) => (
  <article className="group relative flex flex-col p-3 bg-card border border-border rounded-2xl hover:border-primary transition">
    {blog.cover ? (
      <img
        src={blog.cover}
        alt={blog.cover_alt}
        loading="lazy"
        className="rounded-lg aspect-video w-full object-cover"
      />
    ) : (
      <div aria-hidden="true" className="rounded-lg aspect-video w-full bg-secondary grid-pattern" />
    )}

    <div className="flex items-center justify-between gap-2 mt-4 text-xs">
      <span className="text-cyan-glow font-medium">{blog.category.name}</span>
      {blog.is_sponsored && (
        <span className="rounded-full border border-border px-2 py-0.5 text-muted-foreground">
          Sponsorisé par {blog.sponsor_name}
        </span>
      )}
    </div>

    <h3 className="font-semibold text-lg leading-snug mt-2 line-clamp-2">
      {/* Le lien couvre toute la carte */}
      <Link to={`/blog/${blog.slug}`} className="after:absolute after:inset-0 after:rounded-2xl">
        {blog.title}
      </Link>
    </h3>
    <p className="text-sm text-muted-foreground mt-2 line-clamp-2">{blog.excerpt}</p>

    <p className="text-xs text-muted-foreground mt-auto pt-4">
      {blog.author.name}, {formatDate(blog.published_at)}
    </p>
    <div className="flex items-center gap-4 mt-3 text-xs text-muted-foreground">
      <span className="flex items-center gap-1">
        <Clock className="w-3.5 h-3.5" aria-hidden="true" /> {blog.reading_time} min
      </span>
      <span className="flex items-center gap-1" aria-label={`${blog.view_count} vues`}>
        <Eye className="w-3.5 h-3.5" aria-hidden="true" /> {formatCount(blog.view_count)}
      </span>
      <span className="flex items-center gap-1" aria-label={`${blog.reaction_count} réactions`}>
        <Heart className="w-3.5 h-3.5" aria-hidden="true" /> {formatCount(blog.reaction_count)}
      </span>
    </div>
  </article>
);

export default BlogCard;
