import { Link, useSearchParams } from "react-router-dom";
import { Mail, MessageCircle, Phone } from "lucide-react";
import { Field } from "@/components/common/form";
import Seo from "@/components/common/Seo";
import { PageHeader } from "@/components/common/ui";
import InboxForm from "@/components/content/InboxForm";
import { useChoices, useSiteSettings } from "@/hooks/useApi";

export default function Contact() {
  const [searchParams] = useSearchParams();
  const { data: choices } = useChoices();
  const { data: settings } = useSiteSettings();
  const kinds = choices?.contact_kinds ?? [];
  const requested = searchParams.get("type");
  const defaultKind = kinds.some((kind) => kind.value === requested) ? requested : "general";

  const channels = settings
    ? [
        settings.contact_email && { icon: Mail, label: "Email", value: settings.contact_email, href: `mailto:${settings.contact_email}` },
        settings.contact_phone && { icon: Phone, label: "Téléphone", value: settings.contact_phone, href: `tel:${settings.contact_phone.replace(/\s/g, "")}` },
        settings.whatsapp_url && { icon: MessageCircle, label: "WhatsApp", value: "Écrire sur WhatsApp", href: settings.whatsapp_url },
      ].filter(Boolean)
    : [];

  return (
    <>
      <Seo title="Contact" description="Contactez la rédaction de ULB TV : demande de couverture, proposition d'interview ou question." />
      <PageHeader eyebrow="Contact" title="Parlons de votre projet" text="Fondateur, créateur, marque ou partenaire : la rédaction lit tous les messages." />
      <div className="container-page py-12 grid lg:grid-cols-[1fr_2fr] gap-12">
        <aside className="space-y-6">
          <h2 className="text-xl font-bold">Nous joindre directement</h2>
          <ul className="space-y-4">
            {channels.map(({ icon: Icon, label, value, href }) => (
              <li key={label}>
                <a href={href} target={href.startsWith("http") ? "_blank" : undefined} rel="noopener noreferrer" className="flex items-center gap-4 rounded-2xl bg-white border border-line p-4 hover:border-brand">
                  <span className="w-11 h-11 rounded-xl bg-brand/10 text-brand flex items-center justify-center">
                    <Icon className="w-5 h-5" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-xs font-ui font-bold uppercase tracking-wider text-muted">{label}</span>
                    <span className="font-semibold">{value}</span>
                  </span>
                </a>
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted">Pour une offre publicitaire ou un partenariat, utilisez plutôt la page <Link to="/partenariats" className="text-brand underline">Partenariats</Link>.</p>
        </aside>
        <div className="rounded-3xl bg-white border border-line p-6 md:p-10">
          <InboxForm
            endpoint="/contact/"
            kinds={kinds}
            defaultKind={defaultKind}
            successText="Nous vous répondrons par email dans les meilleurs délais."
            extraFields={(errors) => <Field label="Sujet" name="subject" required maxLength={180} error={errors.subject} />}
          />
        </div>
      </div>
    </>
  );
}
