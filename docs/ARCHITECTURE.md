# Architecture d'ULB TV

React/Vite → API REST Django (`/api/v1/`) → PostgreSQL (Supabase). Le frontend ne parle jamais directement à la base.

## Modules du backend

Tous les modules ci-dessous ont leur API et leurs tests. La documentation interactive de l'API est servie à `/api/v1/docs/`.

| Application | Contenu | Adresses principales |
|---|---|---|
| `core` | Socle partagé et paramètres du site (coordonnées, réseaux) | `health/`, `settings/` |
| `accounts` | Comptes, rôles, JWT, mot de passe oublié | `auth/…`, `users/` |
| `categories` | Catégories et tags communs | `categories/`, `tags/` |
| `blogs` | Auteurs, articles, galerie, réactions, favoris | `articles/`, `authors/` |
| `comments` | Fil de discussion, likes, signalements, modération | `comments/` |
| `media` | Vidéos YouTube, Vimeo ou fichier externe | `videos/` |
| `podcasts` | Émissions, épisodes, invités, lecteur audio | `podcasts/shows/`, `podcasts/episodes/`, `podcasts/guests/` |
| `livestreams` | Directs programmés, en cours, rediffusions | `lives/` |
| `startups` | Annuaire validé par l'équipe | `startups/` |
| `events` | Agenda et calendrier | `events/` |
| `creators` | Profils de talents et projets | `creators/` |
| `learning` | Ressources, parcours, progression | `learning/resources/`, `learning/paths/` |
| `newsletter` | Inscription confirmée par email, campagnes | `newsletter/…` |
| `contact` | Contact, couverture médiatique, interview | `contact/` |
| `partnerships` | Partenaires et demandes commerciales | `partners/`, `partnerships/requests/` |
| `advertising` | Campagnes, diffusion, statistiques | `promotions/` |
| `notifications` | Alertes de l'utilisateur | `notifications/` |
| `search` | Recherche dans tous les contenus publics | `search/` |
| `analytics` | Indicateurs du tableau de bord | `analytics/overview/` |

## Trois familles de contenus

Le code commun vit dans `apps/core/models.py` et `apps/core/viewsets.py`.

- **Contenus de l'équipe** (vidéos, podcasts, directs, learning) : brouillon, publié ou archivé. Une date de publication future programme le contenu. L'équipe voit tout avec `?scope=manage`.
- **Fiches de la communauté** (startups, événements, créateurs) : un membre connecté propose une fiche, qui reste invisible jusqu'à sa validation. En cas de refus, le motif n'est visible que par l'auteur et l'équipe. Toute modification par le membre remet la fiche en attente.
- **Formulaires reçus** (contact, partenariats) : ouverts sans compte, limités en débit, protégés des robots par un champ piège. Seule l'équipe peut les lire.

Les propositions de startups et d'événements passent par leurs formulaires structurés, pas par le contact général : chaque demande n'existe qu'à un seul endroit.

## Modèle de données du blog

```
User 1──0..1 Author 1──* Article *──1 Category
                         Article *──* Tag
                         Article 1──* ArticleImage
User 1──* ArticleReaction *──1 Article   (une réaction par utilisateur et par article)
User 1──* SavedArticle    *──1 Article
```

Supprimer un compte conserve sa signature et ses articles. Une catégorie ou un auteur utilisé ne peut pas être supprimé.

## Rôles

Les droits de chaque rôle sont définis dans un seul fichier : `backend/apps/accounts/roles.py`. Les vues vérifient une capacité (`articles.publish`, par exemple), jamais un rôle.

| Action | Journaliste, auteur | Rédacteur en chef | Administrateur |
|---|---|---|---|
| Écrire et soumettre ses brouillons | Oui | Oui | Oui |
| Modifier tous les articles, publier, programmer | Non | Oui | Oui |
| Vidéos, podcasts, directs | Non (responsable média : oui) | Non | Oui |
| Valider startups, événements, créateurs | Non | Oui | Oui |
| Modérer les commentaires | Non (modérateur : oui) | Oui | Oui |
| Newsletter, statistiques | Non | Oui | Oui |
| Publicité, demandes reçues, paramètres | Non | Non | Oui |
| Gérer les comptes | Non | Non | Oui |
| Nommer un administrateur | Non | Non | Super administrateur seulement |

L'interface `/admin/` est réservée au super administrateur. Les autres rôles passeront par le dashboard React.

## Cycle de vie d'un article

`brouillon → en relecture → publié ou programmé → archivé`

Un article programmé apparaît dès que sa date est passée, sans tâche planifiée. Une fois en ligne, son auteur ne peut plus le modifier seul.

## Choix techniques

- **Contenu en Markdown.** Le HTML saisi n'est pas interprété, ce qui évite l'injection de scripts.
- **Contenu sponsorisé.** La base refuse un article sponsorisé sans nom d'annonceur, et le site l'affiche toujours.
- **Schéma PostgreSQL dédié (`DB_SCHEMA`).** Supabase expose le schéma `public` par sa propre API. Isoler les tables évite de les y publier.
- **Vues.** Une lecture est comptée au plus une fois par heure et par visiteur. Le compteur utilise le cache local de chaque processus : prévoir Redis si l'API tourne sur plusieurs processus.
- **Lecteurs vidéo.** Seuls YouTube (en mode sans cookies), Vimeo et les fichiers `.mp4`/`.webm` en https sont intégrés. Un autre lien est refusé, pour qu'une iframe ne puisse pas afficher n'importe quelle page.
- **Publicité.** Une campagne n'est diffusée que validée et pendant sa période. Modifier le visuel ou le lien d'une campagne validée la renvoie en validation. Les adresses utilisent `promotions/`, car les bloqueurs de publicité filtrent le mot « ads ».
- **Commentaires.** Doublons refusés ; plus de deux liens : le message attend un modérateur ; trois signalements le masquent. Un message supprimé laisse sa place dans le fil, pour que les réponses restent lisibles.
- **Fichiers.** Le format est contrôlé sur le contenu du fichier, pas sur son extension. Limites : images 5 Mo, audio 150 Mo, documents 25 Mo.
- **Erreurs.** Toutes ont la forme `{"error": {"code", "message", "fields"}}`.
