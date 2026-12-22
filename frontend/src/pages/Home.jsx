import { Mail, Mic, Newspaper, Rocket } from "lucide-react";
import Seo from "@/components/common/Seo";
import { ButtonLink, SectionHeader, SkeletonGrid } from "@/components/common/ui";
import Hero from "@/components/content/Hero";
import NewsletterBand from "@/components/content/NewsletterBand";
import {
  ArticleCard,
  CreatorCard,
  EpisodeCard,
  EventCard,
  LiveCard,
  ResourceCard,
  StartupCard,
  VideoCard,
} from "@/components/content/cards";
import { AdSlot } from "@/components/content/media";
import { useList } from "@/hooks/useApi";

const items = (query) => query.data?.results ?? query.data ?? [];

/**
 * Section d'accueil alimentée par l'API. Elle disparaît tant qu'il n'y a rien à montrer :
 * aucune donnée de démonstration n'est affichée à la place des contenus réels.
 */
function HomeSection({ query, dark = false, muted = false, skeleton = true, children, ...header }) {
  if (query.isPending) {
    return skeleton ? (
      <section className="container-page py-16">
        <SkeletonGrid count={3} />
      </section>
    ) : null;
  }
  const list = items(query);
  if (query.isError || !list.length) return null;
  const background = dark ? "bg-navy" : muted ? "bg-white" : "";
  return (
    <section className={background}>
      <div className="container-page py-16 md:py-20">
        <SectionHeader dark={dark} {...header} />
        {children(list)}
      </div>
    </section>
  );
}

const PILLARS = [
  { icon: Newspaper, title: "Informer", text: "L'actualité tech du continent, vérifiée et expliquée." },
  { icon: Rocket, title: "Révéler", text: "Les startups, créateurs et talents qui bâtissent l'Afrique numérique." },
  { icon: Mic, title: "Transmettre", text: "Interviews, podcasts et formations pour apprendre des meilleurs." },
];

export default function Home() {
  const featured = useList("articles", "/articles/", { featured: true, page_size: 1 });
  const latest = useList("articles", "/articles/", { page_size: 7 });
  const videos = useList("videos", "/videos/", { page_size: 4 });
  const lives = useList("lives", "/lives/", { state: "live", page_size: 3 });
  const upcomingLives = useList("lives", "/lives/", { state: "scheduled", page_size: 3 });
  const episodes = useList("episodes", "/podcasts/episodes/", { page_size: 4 });
  const startups = useList("startups", "/startups/", { page_size: 3 });
  const events = useList("events", "/events/", { period: "upcoming", page_size: 3 });
  const resources = useList("resources", "/learning/resources/", { page_size: 3 });
  const creators = useList("creators", "/creators/", { page_size: 4 });
  const partners = useList("partners", "/partners/", { page_size: 12 });

  // La une : l'article mis en avant, sinon le plus récent.
  const latestItems = items(latest);
  const hero = items(featured)[0] ?? latestItems[0];
  const others = latestItems.filter((article) => article.id !== hero?.id);
  const liveNow = items(lives).length ? lives : upcomingLives;

  return (
    <>
      <Seo />
      {latest.isPending ? <div className="bg-navy h-[480px]" aria-hidden="true" /> : <Hero article={hero} secondary={others.slice(0, 2)} />}

      {/* Actualités */}
      <HomeSection query={{ ...latest, data: others.slice(2) }} title="Dernières actualités" text="L'essentiel de la tech africaine." to="/blog">
        {(list) => (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {list.map((article) => (
              <ArticleCard key={article.id} article={article} />
            ))}
          </div>
        )}
      </HomeSection>

      <div className="container-page">
        <AdSlot placement="home_banner" className="mb-8" />
      </div>

      {/* Live */}
      <HomeSection query={liveNow} skeleton={false} muted title="ULB TV Live" text="Émissions en direct et prochains rendez-vous." to="/live">
        {(list) => (
          <div className="grid gap-6 md:grid-cols-3">
            {list.map((live) => (
              <LiveCard key={live.id} live={live} />
            ))}
          </div>
        )}
      </HomeSection>

      {/* Vidéos */}
      <HomeSection query={videos} dark title="Vidéos" text="Interviews, reportages et documentaires." to="/videos">
        {(list) => (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {list.map((video) => (
              <VideoCard key={video.id} video={video} dark />
            ))}
          </div>
        )}
      </HomeSection>

      {/* Podcasts */}
      <HomeSection query={episodes} title="Podcasts" text="Les conversations qui font avancer l'écosystème." to="/podcasts">
        {(list) => (
          <div className="grid gap-4 md:grid-cols-2">
            {list.map((episode) => (
              <EpisodeCard key={episode.id} episode={episode} />
            ))}
          </div>
        )}
      </HomeSection>

      {/* Startups */}
      <HomeSection query={startups} muted title="Startups africaines" text="Les jeunes pousses qui innovent sur le continent." to="/startups">
        {(list) => (
          <div className="grid gap-6 md:grid-cols-3">
            {list.map((startup) => (
              <StartupCard key={startup.id} startup={startup} />
            ))}
          </div>
        )}
      </HomeSection>

      {/* Événements */}
      <HomeSection query={events} title="Agenda tech" text="Conférences, hackathons et meetups à venir." to="/evenements">
        {(list) => (
          <div className="grid gap-4">
            {list.map((event) => (
              <EventCard key={event.id} event={event} />
            ))}
          </div>
        )}
      </HomeSection>

      {/* Learning */}
      <HomeSection query={resources} muted title="Apprendre avec ULB TV" text="Tutoriels et guides pour progresser." to="/learning">
        {(list) => (
          <div className="grid gap-6 md:grid-cols-3">
            {list.map((resource) => (
              <ResourceCard key={resource.id} resource={resource} />
            ))}
          </div>
        )}
      </HomeSection>

      {/* Créateurs */}
      <HomeSection query={creators} title="Créateurs à suivre" text="Designers, développeurs, vidéastes et formateurs." to="/createurs">
        {(list) => (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {list.map((creator) => (
              <CreatorCard key={creator.id} creator={creator} />
            ))}
          </div>
        )}
      </HomeSection>

      {/* Mission */}
      <section className="bg-white">
        <div className="container-page py-16 md:py-20 grid lg:grid-cols-[1fr_2fr] gap-12">
          <div>
            <p className="font-ui text-sm font-semibold uppercase tracking-wider text-brand">Notre mission</p>
            <h2 className="text-3xl font-bold mt-3">Raconter l'Afrique qui innove, au monde entier.</h2>
            <ButtonLink to="/a-propos" variant="secondary" className="mt-6">
              En savoir plus
            </ButtonLink>
          </div>
          <div className="grid sm:grid-cols-3 gap-8">
            {PILLARS.map(({ icon: Icon, title, text }) => (
              <div key={title}>
                <span className="w-11 h-11 rounded-xl bg-brand/10 text-brand flex items-center justify-center">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </span>
                <h3 className="text-lg font-semibold mt-4">{title}</h3>
                <p className="text-muted mt-2 text-sm">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Partenaires */}
      <HomeSection query={partners} skeleton={false} title="Ils nous accompagnent" to="/partenariats" linkLabel="Devenir partenaire">
        {(list) => (
          <ul className="flex flex-wrap items-center gap-x-12 gap-y-6">
            {list.map((partner) => (
              <li key={partner.id}>
                <a href={partner.website || undefined} target="_blank" rel="noopener noreferrer" title={partner.name}>
                  {partner.logo ? (
                    <img src={partner.logo} alt={partner.name} className="h-10 w-auto grayscale hover:grayscale-0 transition" loading="lazy" />
                  ) : (
                    <span className="font-display font-semibold text-lg text-muted">{partner.name}</span>
                  )}
                </a>
              </li>
            ))}
          </ul>
        )}
      </HomeSection>

      <NewsletterBand />

      {/* Contact */}
      <section className="container-page py-16 text-center">
        <Mail className="w-8 h-8 text-brand mx-auto" aria-hidden="true" />
        <h2 className="text-2xl md:text-3xl font-bold mt-4">Une startup, un événement ou une histoire à raconter ?</h2>
        <p className="text-muted mt-3 max-w-xl mx-auto">La rédaction lit toutes les propositions.</p>
        <div className="flex flex-wrap justify-center gap-3 mt-8">
          <ButtonLink to="/contact?type=coverage">Demander une couverture</ButtonLink>
          <ButtonLink to="/startups/proposer" variant="secondary">
            Proposer une startup
          </ButtonLink>
        </div>
      </section>
    </>
  );
}
