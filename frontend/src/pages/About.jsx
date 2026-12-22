import { Eye, Target, Zap } from "lucide-react";
import Seo from "@/components/common/Seo";
import { ButtonLink, PageHeader } from "@/components/common/ui";

const PILLARS = [
  {
    icon: Target,
    title: "Mission",
    text: "Informer, former et amplifier la voix des innovateurs africains qui façonnent l'ère numérique.",
  },
  {
    icon: Eye,
    title: "Vision",
    text: "Devenir le média de référence de la technologie, des startups et de la création numérique africaines.",
  },
  {
    icon: Zap,
    title: "Impact",
    text: "Donner de la visibilité aux fondateurs, créateurs et ingénieurs, et accélérer l'écosystème tech du continent.",
  },
];

const OFFER = [
  ["Le magazine", "Actualités, analyses, enquêtes et portraits.", "/blog"],
  ["Les vidéos", "Interviews, reportages, documentaires et émissions.", "/videos"],
  ["Les podcasts", "Des conversations avec les bâtisseurs de la tech.", "/podcasts"],
  ["ULB TV Live", "Débats et couvertures d'événements en direct.", "/live"],
  ["Startups et créateurs", "Des annuaires pour gagner en visibilité.", "/startups"],
  ["Learning", "Tutoriels, guides et parcours gratuits.", "/learning"],
];

export default function About() {
  return (
    <>
      <Seo title="À propos" description="ULB TV, média africain de la technologie : notre mission, notre vision et notre offre." />
      <PageHeader
        eyebrow="À propos de ULB TV"
        title="La voix de l'écosystème tech africain"
        text="Un média technologique africain de nouvelle génération, consacré à l'innovation, aux startups, au génie logiciel, à l'intelligence artificielle et aux créateurs numériques."
      />
      <section className="container-page py-16 grid md:grid-cols-3 gap-6">
        {PILLARS.map(({ icon: Icon, title, text }) => (
          <div key={title} className="rounded-3xl bg-white border border-line p-8">
            <span className="w-12 h-12 rounded-xl bg-brand text-white flex items-center justify-center">
              <Icon className="w-5 h-5" aria-hidden="true" />
            </span>
            <h2 className="text-2xl font-semibold mt-6">{title}</h2>
            <p className="text-muted mt-3 leading-relaxed">{text}</p>
          </div>
        ))}
      </section>
      <section className="bg-white border-y border-line">
        <div className="container-page py-16">
          <h2 className="text-3xl font-bold">Ce que nous proposons</h2>
          <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-8 mt-10">
            {OFFER.map(([title, text, to]) => (
              <li key={title}>
                <ButtonLink to={to} variant="ghost" className="-ml-5 text-lg">
                  {title}
                </ButtonLink>
                <p className="text-muted">{text}</p>
              </li>
            ))}
          </ul>
        </div>
      </section>
      <section className="container-page py-16 text-center">
        <h2 className="text-3xl font-bold">Travaillons ensemble</h2>
        <p className="text-muted mt-3 max-w-xl mx-auto">Fondateur, créateur, marque ou partenaire : nous serions ravis d'échanger avec vous.</p>
        <div className="flex flex-wrap justify-center gap-3 mt-8">
          <ButtonLink to="/contact">Nous contacter</ButtonLink>
          <ButtonLink to="/partenariats" variant="secondary">
            Devenir partenaire
          </ButtonLink>
        </div>
      </section>
    </>
  );
}
