import NewsletterForm from "./NewsletterForm";

export default function NewsletterBand({ source = "home" }) {
  return (
    <section className="bg-linear-to-br from-navy to-[#0b2a55] text-white">
      <div className="container-page py-16 md:py-20 grid md:grid-cols-2 gap-10 items-center">
        <div>
          <p className="font-ui text-sm font-semibold uppercase tracking-wider text-sky">Newsletter</p>
          <h2 className="text-3xl md:text-4xl font-bold mt-3">L'essentiel de la tech africaine, chaque semaine.</h2>
          <p className="text-white/70 mt-4">Les articles, vidéos, podcasts et événements à ne pas manquer, directement dans votre boîte mail.</p>
        </div>
        <NewsletterForm source={source} dark />
      </div>
    </section>
  );
}
