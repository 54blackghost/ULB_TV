# Installation

Prérequis : Python 3.13 et Node.js 24.

## Backend

```powershell
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env      # seulement si .env n'existe pas encore
python manage.py migrate
python manage.py createsuperuser
python manage.py runserver
```

- Documentation de l'API : http://127.0.0.1:8000/api/v1/docs/
- Administration : http://127.0.0.1:8000/admin/

Si `DATABASE_URL` est absente ou vide, le projet utilise une base SQLite locale (`backend/dev.sqlite3`).

En développement, les emails (confirmation de newsletter, mot de passe oublié) s'affichent dans le terminal du serveur au lieu d'être envoyés.

## Connecter Supabase

1. Dans Supabase, ouvrir **Connect**, choisir **Session pooler** (port 5432) et copier l'adresse dans `DATABASE_URL`. L'hôte direct `db.<ref>.supabase.co` n'est joignable qu'en IPv6.
2. Dans l'éditeur SQL de Supabase : `CREATE SCHEMA IF NOT EXISTS ulbtv;`
3. Dans `backend/.env`, ajouter `DB_SCHEMA=ulbtv`.
4. Lancer `python manage.py migrate`.

L'erreur `InconsistentMigrationHistory` signifie que `DB_SCHEMA` manque et que Django a trouvé les tables de l'ancienne version dans `public`. Rien n'a été modifié : ajouter la variable et relancer.

## Frontend

```powershell
cd frontend
npm install
copy .env.example .env
npm run dev
```

## Tests

```powershell
cd backend
python manage.py test --settings=config.settings.test
```

Les tests n'utilisent jamais `DATABASE_URL`. Pour les lancer sur un PostgreSQL local, définir `TEST_DATABASE_URL`, et `DATABASE_SSL=false` s'il n'accepte pas SSL.

## Production

Utiliser `DJANGO_SETTINGS_MODULE=config.settings.production`. `SECRET_KEY`, `ALLOWED_HOSTS` et `DATABASE_URL` sont obligatoires ; les autres variables sont décrites dans `backend/.env.example`.

```bash
pip install -r requirements.txt
python manage.py collectstatic --noinput
python manage.py migrate
gunicorn config.wsgi
```

Planifier la commande `python manage.py send_newsletter` toutes les 5 minutes (Cron Job sur Render) : elle envoie les campagnes lancées depuis le dashboard. Elle reprend là où elle s'est arrêtée en cas d'interruption.

Configurer aussi le stockage S3 : sur Render, les images envoyées sur le disque disparaissent à chaque déploiement.
