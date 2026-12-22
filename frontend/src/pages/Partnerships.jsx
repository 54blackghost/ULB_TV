import { useSearchParams } from "react-router-dom";
import { BarChart3, Megaphone, Mic, Rocket } from "lucide-react";
import { Field } from "@/components/common/form";
import Seo from "@/components/common/Seo";
import { PageHeader } from "@/components/common/ui";
import InboxForm from "@/components/content/InboxForm";
import { useChoices, useList } from "@/hooks/useApi";

const OFFERS = [
  { icon: Megaphone, title: "Espaces publicitaires", text: "Bannières et vidéos sur le site et dans la newsletter, validées par la rédaction avant diffusion." },
  { icon: BarChart3, title: "Contenus sponsorisés", text: "Articles et vidéos produits avec vous, toujours signalés comme sponsorisés." },
  { icon: Rocket, title: "Promotion de startups", text: "Mise en avant de votre startup auprès de notre communauté." },
  { icon: Mic, title: "Podcasts et événements", text: "Sponsoring d'émissions et couverture de vos événements." },
];

export default function Partnerships() {
  const [searchParams] = useSearchParams();
  const { data: choices } = useChoices();
  const partners = useList("partners", "/partners/", { page_size: 50 });
  const kinds = choices?.partnership_kinds ?? [];
  const requested = searchParams.get("type");
  const defaultKind = kinds.some((kind) => kind.value === requested) ? requested : "partnership";
  const partnerList = partners.data?.results ?? [];

  return (
    <>
      <Seo title="Partenariats et publicité" description="Annoncer sur ULB TV, sponsoriser un contenu ou devenir partenaire du média de la tech africaine." />
      <PageHeader eyebrow="Partenariats" title="Touchez l'écosystème tech africain" text="Marques, institutions, startups : construisons ensemble des formats utiles à notre audience." />
      <section className="container-page py-16 grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {OFFERS.map(({ icon: Icon, title, text }) => (
          <div key={title} className="rounded-2xl bg-white border border-line p-6">
            <Icon className="w-6 h-6 text-brand" aria-hidden="true" />
            <h2 className="text-lg font-semibold mt-4">{title}</h2>
            <p className="text-sm text-muted mt-2">{text}</p>
          </div>
        ))}
      </section>
      {partnerList.length > 0 && (
        <section className="bg-white border-y border-line">
          <div className="container-page py-14">
            <h2 className="text-2xl font-bold mb-8">Ils nous font confiance</h2>
            <ul className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-8 items-center">
              {partnerList.map((partner) => (
                <li key={partner.id} className="text-center">
                  <a href={partner.website || undefined} target="_blank" rel="noopener noreferrer" title={partner.description || partner.name}>
                    {partner.logo ? (
                      <img src={partner.logo} alt={partner.name} loading="lazy" className="h-12 w-auto mx-auto" />
                    ) : (
                      <span className="font-display font-semibold">{partner.name}</span>
                    )}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
      <section className="container-page max-w-3xl py-16">
        <h2 className="text-3xl font-bold">Faire une demande</h2>
        <p className="text-muted mt-2 mb-8">Décrivez votre projet : nous revenons vers vous avec une proposition adaptée.</p>
        <div className="rounded-3xl bg-white border border-line p-6 md:p-10">
          <InboxForm
            endpoint="/partnerships/requests/"
            kinds={kinds}
            defaultKind={defaultKind}
            successText="Notre équipe partenariats vous contactera rapidement."
            extraFields={(errors) => <Field label="Budget indicatif" name="budget" maxLength={60} hint="Facultatif. Ex. : 500 000 FCFA" error={errors.budget} />}
          />
        </div>
      </section>
    </>
  );
}
