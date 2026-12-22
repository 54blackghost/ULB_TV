import { useEffect, useRef, useState } from "react";
import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { Bell, LayoutDashboard, LogOut, Menu, Search, User, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { buttonClass } from "@/components/common/ui";
import { useAuth } from "@/context/AuthContext";
import { api } from "@/lib/api";

export const NAVIGATION = [
  { to: "/", label: "Accueil", end: true },
  { to: "/actualites", label: "Actualités" },
  { to: "/blog", label: "Blogs" },
  { to: "/videos", label: "Vidéos" },
  { to: "/podcasts", label: "Podcasts" },
  { to: "/startups", label: "Startups" },
  { to: "/evenements", label: "Événements" },
  { to: "/learning", label: "Learning" },
];

export function Logo({ className = "" }) {
  return (
    <Link to="/" className={`font-display font-bold text-xl tracking-tight text-white ${className}`} aria-label="ULB TV, accueil">
      ULB<span className="text-sky"> TV</span>
    </Link>
  );
}

function SearchForm({ onDone, autoFocus }) {
  const navigate = useNavigate();
  const submit = (event) => {
    event.preventDefault();
    const query = new FormData(event.currentTarget).get("q").trim();
    if (query.length < 2) return;
    navigate(`/recherche?q=${encodeURIComponent(query)}`);
    onDone?.();
  };
  return (
    <form role="search" onSubmit={submit} className="relative">
      <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-white/60" aria-hidden="true" />
      <input
        type="search"
        name="q"
        minLength={2}
        autoFocus={autoFocus}
        aria-label="Rechercher sur ULB TV"
        placeholder="Rechercher articles, vidéos, startups…"
        className="w-full rounded-full bg-white/10 border border-white/15 pl-10 pr-4 py-2.5 text-sm text-white placeholder:text-white/50 outline-none focus:border-sky"
      />
    </form>
  );
}

function UserMenu() {
  const { user, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const { data } = useQuery({
    queryKey: ["notifications", "unread"],
    queryFn: async () => (await api.get("/notifications/unread-count/")).data,
    refetchInterval: 60_000,
  });

  useEffect(() => {
    const close = (event) => !ref.current?.contains(event.target) && setOpen(false);
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);

  const unread = data?.unread ?? 0;
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="relative flex items-center gap-2 rounded-full bg-white/10 hover:bg-white/15 pl-1 pr-3 py-1 text-sm text-white cursor-pointer"
      >
        {user.avatar ? (
          <img src={user.avatar} alt="" className="w-8 h-8 rounded-full object-cover" />
        ) : (
          <span className="w-8 h-8 rounded-full bg-brand flex items-center justify-center font-semibold">
            {user.first_name?.[0] ?? "?"}
          </span>
        )}
        <span className="hidden xl:inline font-ui font-semibold">{user.first_name}</span>
        {unread > 0 && (
          <span className="absolute -top-1 -right-1 min-w-5 h-5 px-1 rounded-full bg-live text-[11px] font-bold flex items-center justify-center">
            {unread}
            <span className="sr-only"> notifications non lues</span>
          </span>
        )}
      </button>
      {open && (
        <div role="menu" className="absolute right-0 mt-2 w-60 rounded-xl bg-white text-ink shadow-xl border border-line py-2 z-50">
          <p className="px-4 pb-2 text-xs text-muted border-b border-line truncate">{user.email}</p>
          <Link role="menuitem" to="/profil" onClick={() => setOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-mist">
            <User className="w-4 h-4" aria-hidden="true" /> Mon profil
          </Link>
          <Link role="menuitem" to="/profil#notifications" onClick={() => setOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-mist">
            <Bell className="w-4 h-4" aria-hidden="true" /> Notifications {unread > 0 && `(${unread})`}
          </Link>
          {user.capabilities.length > 0 && (
            <Link role="menuitem" to="/tableau-de-bord" onClick={() => setOpen(false)} className="flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-mist">
              <LayoutDashboard className="w-4 h-4" aria-hidden="true" /> Tableau de bord
            </Link>
          )}
          <button role="menuitem" type="button" onClick={logout} className="w-full flex items-center gap-2 px-4 py-2.5 text-sm hover:bg-mist cursor-pointer">
            <LogOut className="w-4 h-4" aria-hidden="true" /> Se déconnecter
          </button>
        </div>
      )}
    </div>
  );
}

export default function Header() {
  const { isAuthenticated, status } = useAuth();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const location = useLocation();
  const loginTo = `/connexion?next=${encodeURIComponent(location.pathname + location.search)}`;

  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    document.body.style.overflow = menuOpen ? "hidden" : "";
  }, [menuOpen]);

  const linkClass = ({ isActive }) =>
    `font-ui text-sm font-semibold transition-colors ${isActive ? "text-white" : "text-white/65 hover:text-white"}`;

  return (
    <header className="sticky top-0 z-40 bg-navy/95 backdrop-blur border-b border-white/10">
      <a href="#contenu" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-3 bg-white text-navy px-3 py-2 rounded">
        Aller au contenu
      </a>
      <div className="container-page flex items-center gap-6 h-16">
        <Logo />
        <nav aria-label="Navigation principale" className="hidden lg:flex items-center gap-5 ml-4">
          {NAVIGATION.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={linkClass}>
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <Link to="/live" className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-white/20 px-3 py-1.5 font-ui text-xs font-bold text-white hover:bg-white/10">
            <span className="w-2 h-2 rounded-full bg-live" aria-hidden="true" /> LIVE
          </Link>
          <button
            type="button"
            onClick={() => setSearchOpen(!searchOpen)}
            aria-expanded={searchOpen}
            aria-label="Rechercher"
            className="p-2 rounded-full text-white hover:bg-white/10 cursor-pointer"
          >
            <Search className="w-5 h-5" aria-hidden="true" />
          </button>
          {isAuthenticated ? (
            <UserMenu />
          ) : (
            status !== "loading" && (
              <Link to={loginTo} className="hidden md:inline font-ui text-sm font-semibold text-white/80 hover:text-white px-2">
                Se connecter
              </Link>
            )
          )}
          <Link to="/newsletter" className={buttonClass({ size: "sm", className: "hidden md:inline-flex" })}>
            S'abonner
          </Link>
          <button
            type="button"
            onClick={() => setMenuOpen(true)}
            aria-label="Ouvrir le menu"
            className="lg:hidden p-2 rounded-full text-white hover:bg-white/10 cursor-pointer"
          >
            <Menu className="w-6 h-6" aria-hidden="true" />
          </button>
        </div>
      </div>

      {searchOpen && (
        <div className="border-t border-white/10">
          <div className="container-page py-3">
            <SearchForm autoFocus onDone={() => setSearchOpen(false)} />
          </div>
        </div>
      )}

      {menuOpen && (
        <div role="dialog" aria-modal="true" aria-label="Menu" className="lg:hidden fixed inset-0 z-50 bg-navy overflow-y-auto">
          <div className="container-page flex items-center justify-between h-16">
            <Logo />
            <button type="button" onClick={() => setMenuOpen(false)} aria-label="Fermer le menu" className="p-2 text-white cursor-pointer">
              <X className="w-6 h-6" aria-hidden="true" />
            </button>
          </div>
          <nav aria-label="Navigation mobile" className="container-page flex flex-col gap-1 pb-10">
            {[...NAVIGATION, { to: "/live", label: "ULB TV Live" }, { to: "/createurs", label: "Créateurs" }].map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  `font-display text-2xl font-semibold py-2.5 ${isActive ? "text-sky" : "text-white"}`
                }
              >
                {item.label}
              </NavLink>
            ))}
            <div className="flex flex-wrap gap-3 mt-6">
              {!isAuthenticated && (
                <Link to={loginTo} className={buttonClass({ variant: "outlineLight" })}>
                  Se connecter
                </Link>
              )}
              <Link to="/newsletter" className={buttonClass()}>
                S'abonner à la newsletter
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
