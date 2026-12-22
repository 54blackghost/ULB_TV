import { Link } from "react-router-dom";
import { Facebook, Instagram, Linkedin, Mail, MessageCircle, Phone, Twitter, Youtube } from "lucide-react";
import NewsletterForm from "@/components/content/NewsletterForm";
import { useSiteSettings } from "@/hooks/useApi";
import { Logo, NAVIGATION } from "./Header";

const COLUMNS = [
  { title: "Contenus", links: NAVIGATION.slice(1) },
  {
    title: "ULB TV",
    links: [
      { to: "/a-propos", label: "À propos" },
      { to: "/live", label: "ULB TV Live" },
      { to: "/createurs", label: "Créateurs" },
      { to: "/partenariats", label: "Partenariats" },
      { to: "/contact", label: "Contact" },
    ],
  },
  {
    title: "Participer",
    links: [
      { to: "/startups/proposer", label: "Proposer une startup" },
      { to: "/evenements/proposer", label: "Proposer un événement" },
      { to: "/createurs/proposer", label: "Créer mon profil" },
      { to: "/contact?type=interview", label: "Proposer une interview" },
    ],
  },
];

const SOCIALS = [
  ["youtube_url", "YouTube", Youtube],
  ["facebook_url", "Facebook", Facebook],
  ["instagram_url", "Instagram", Instagram],
  ["linkedin_url", "LinkedIn", Linkedin],
  ["x_url", "X", Twitter],
  ["whatsapp_url", "WhatsApp", MessageCircle],
];

export default function Footer() {
  const { data: settings } = useSiteSettings();
  const socials = SOCIALS.filter(([field]) => settings?.[field]);

  return (
    <footer className="bg-navy text-white mt-auto">
      <div className="container-page py-14 grid gap-12 lg:grid-cols-[1.3fr_2fr]">
        <div>
          <Logo className="text-2xl" />
          <p className="text-white/70 mt-3 max-w-sm">La voix de la tech africaine. Africa to the World.</p>
          <div className="mt-6 max-w-sm">
            <p className="font-ui text-sm font-semibold mb-3">Recevez l'essentiel de la tech africaine</p>
            <NewsletterForm source="footer" dark />
          </div>
          {socials.length > 0 && (
            <ul className="flex gap-2 mt-6" aria-label="Réseaux sociaux">
              {socials.map(([field, label, Icon]) => (
                <li key={field}>
                  <a
                    href={settings[field]}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={label}
                    className="w-10 h-10 rounded-full bg-white/10 hover:bg-brand flex items-center justify-center transition-colors"
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="grid gap-10 sm:grid-cols-3">
          {COLUMNS.map((column) => (
            <nav key={column.title} aria-label={column.title}>
              <h2 className="font-ui text-sm font-bold uppercase tracking-wider text-white/50">{column.title}</h2>
              <ul className="mt-4 space-y-2.5">
                {column.links.map((link) => (
                  <li key={link.to}>
                    <Link to={link.to} className="text-sm text-white/80 hover:text-white">
                      {link.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="container-page py-6 flex flex-col md:flex-row gap-4 md:items-center justify-between text-sm text-white/60">
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            {settings?.contact_email && (
              <a href={`mailto:${settings.contact_email}`} className="inline-flex items-center gap-2 hover:text-white">
                <Mail className="w-4 h-4" aria-hidden="true" /> {settings.contact_email}
              </a>
            )}
            {settings?.contact_phone && (
              <a href={`tel:${settings.contact_phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-2 hover:text-white">
                <Phone className="w-4 h-4" aria-hidden="true" /> {settings.contact_phone}
              </a>
            )}
          </div>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <Link to="/mentions-legales" className="hover:text-white">
              Mentions légales
            </Link>
            <Link to="/confidentialite" className="hover:text-white">
              Confidentialité
            </Link>
            <span>© {new Date().getFullYear()} ULB TV</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
