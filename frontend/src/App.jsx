import { lazy } from "react";
import { Navigate, Route, Routes, useParams } from "react-router-dom";
import Layout, { RequireAuth } from "@/components/layout/Layout";
import Home from "@/pages/Home";

/** Chargement à la demande d'une page exportée sous un nom donné. */
const page = (loader, name = "default") => lazy(() => loader().then((module) => ({ default: module[name] })));

const Blogs = page(() => import("@/pages/Blogs"));
const BlogDetails = page(() => import("@/pages/BlogDetails"));
const Videos = page(() => import("@/pages/Videos"));
const VideoDetail = page(() => import("@/pages/Videos"), "VideoDetail");
const Podcasts = page(() => import("@/pages/Podcasts"));
const PodcastShow = page(() => import("@/pages/Podcasts"), "PodcastShow");
const EpisodeDetail = page(() => import("@/pages/Podcasts"), "EpisodeDetail");
const Lives = page(() => import("@/pages/Live"));
const LiveDetail = page(() => import("@/pages/Live"), "LiveDetail");
const Startups = page(() => import("@/pages/Startups"));
const StartupDetail = page(() => import("@/pages/Startups"), "StartupDetail");
const Events = page(() => import("@/pages/Events"));
const EventDetail = page(() => import("@/pages/Events"), "EventDetail");
const Learning = page(() => import("@/pages/Learning"));
const ResourceDetail = page(() => import("@/pages/Learning"), "ResourceDetail");
const PathDetail = page(() => import("@/pages/Learning"), "PathDetail");
const Creators = page(() => import("@/pages/Creators"));
const CreatorDetail = page(() => import("@/pages/Creators"), "CreatorDetail");
const SubmitStartup = page(() => import("@/pages/Submit"), "SubmitStartup");
const SubmitEvent = page(() => import("@/pages/Submit"), "SubmitEvent");
const SubmitCreator = page(() => import("@/pages/Submit"), "SubmitCreator");
const About = page(() => import("@/pages/About"));
const Contact = page(() => import("@/pages/Contact"));
const Partnerships = page(() => import("@/pages/Partnerships"));
const Newsletter = page(() => import("@/pages/Newsletter"));
const NewsletterConfirm = page(() => import("@/pages/Newsletter"), "NewsletterConfirm");
const NewsletterUnsubscribe = page(() => import("@/pages/Newsletter"), "NewsletterUnsubscribe");
const Search = page(() => import("@/pages/Search"));
const Login = page(() => import("@/pages/account/Auth"), "Login");
const Register = page(() => import("@/pages/account/Auth"), "Register");
const ForgotPassword = page(() => import("@/pages/account/Auth"), "ForgotPassword");
const ResetPassword = page(() => import("@/pages/account/Auth"), "ResetPassword");
const Profile = page(() => import("@/pages/account/Profile"));
const LegalNotice = page(() => import("@/pages/legal/Legal"), "LegalNotice");
const Privacy = page(() => import("@/pages/legal/Legal"), "Privacy");
const NotFound = page(() => import("@/pages/NotFound"));
const Dashboard = page(() => import("@/pages/dashboard/Dashboard"));

const member = (element) => <RequireAuth>{element}</RequireAuth>;

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route index element={<Home />} />
        <Route path="actualites" element={<Blogs category="actualites-tech" />} />
        <Route path="blog" element={<Blogs />} />
        <Route path="blog/:slug" element={<BlogDetails />} />
        <Route path="videos" element={<Videos />} />
        <Route path="videos/:slug" element={<VideoDetail />} />
        <Route path="podcasts" element={<Podcasts />} />
        <Route path="podcasts/episodes/:slug" element={<EpisodeDetail />} />
        <Route path="podcasts/:slug" element={<PodcastShow />} />
        <Route path="live" element={<Lives />} />
        <Route path="live/:slug" element={<LiveDetail />} />
        <Route path="startups" element={<Startups />} />
        <Route path="startups/proposer" element={member(<SubmitStartup />)} />
        <Route path="startups/:slug" element={<StartupDetail />} />
        <Route path="evenements" element={<Events />} />
        <Route path="evenements/proposer" element={member(<SubmitEvent />)} />
        <Route path="evenements/:slug" element={<EventDetail />} />
        <Route path="learning" element={<Learning />} />
        <Route path="learning/parcours/:slug" element={<PathDetail />} />
        <Route path="learning/:slug" element={<ResourceDetail />} />
        <Route path="createurs" element={<Creators />} />
        <Route path="createurs/proposer" element={member(<SubmitCreator />)} />
        <Route path="createurs/:slug" element={<CreatorDetail />} />
        <Route path="a-propos" element={<About />} />
        <Route path="contact" element={<Contact />} />
        <Route path="partenariats" element={<Partnerships />} />
        <Route path="newsletter" element={<Newsletter />} />
        <Route path="newsletter/confirmation" element={<NewsletterConfirm />} />
        <Route path="newsletter/desabonnement" element={<NewsletterUnsubscribe />} />
        <Route path="recherche" element={<Search />} />
        <Route path="connexion" element={<Login />} />
        <Route path="inscription" element={<Register />} />
        <Route path="mot-de-passe/oublie" element={<ForgotPassword />} />
        <Route path="mot-de-passe/nouveau" element={<ResetPassword />} />
        <Route path="profil" element={member(<Profile />)} />
        <Route path="tableau-de-bord" element={member(<Dashboard />)} />
        <Route path="tableau-de-bord/:section" element={member(<Dashboard />)} />
        <Route path="mentions-legales" element={<LegalNotice />} />
        <Route path="confidentialite" element={<Privacy />} />
        {/* Anciennes adresses du site */}
        <Route path="blogs" element={<Navigate to="/blog" replace />} />
        <Route path="blogs/:slug" element={<LegacyBlogRedirect />} />
        <Route path="about" element={<Navigate to="/a-propos" replace />} />
        <Route path="events" element={<Navigate to="/evenements" replace />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}

function LegacyBlogRedirect() {
  const { slug } = useParams();
  return <Navigate to={`/blog/${slug}`} replace />;
}
