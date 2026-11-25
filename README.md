# GSB AppliFrais

Application web de gestion des **notes de frais** des visiteurs médicaux du
laboratoire Galaxy Swiss Bourdin (projet BTS SIO, spécialité SLAM).

- Le **visiteur** crée sa fiche du mois, saisit ses frais forfaitisés
  (kilomètres, repas, nuitées, forfaits étape) et ses frais hors forfait, peut
  **scanner un reçu** (l'OCR propose le montant), puis clôture sa fiche.
- Le **comptable** consulte toutes les fiches, valide les fiches clôturées et
  consulte les **statistiques** des frais forfaitisés par type.

## Technologies

| Partie | Technologie |
| --- | --- |
| Interface (front) | React + Vite, React Router |
| API (back) | Node.js, Express 5, Zod (validation), JWT (authentification), Helmet |
| Base de données | MongoDB Atlas, via Mongoose |
| Stockage des reçus | Supabase Storage, via son API compatible S3 (`@aws-sdk/client-s3`) |
| Lecture des reçus (OCR) | tesseract.js |

## Lancer le projet

1. Copier `backend/.env.example` en `backend/.env` et le remplir : chaîne de
   connexion MongoDB Atlas, secret JWT, et les accès Supabase Storage
   (`S3_REGION`, `S3_BUCKET`, `S3_ENDPOINT`, `S3_KEY`, `S3_SECRET`).
2. Créer `frontend/.env` avec l'adresse de l'API :
   `VITE_API_URL=http://localhost:3000/api/v1`
3. Installer les dépendances dans les trois dossiers :
   ```bash
   npm install
   npm install --prefix backend
   npm install --prefix frontend
   ```
4. Créer le jeu de test (efface puis recrée les comptes et les fiches) :
   ```bash
   npm run seed --prefix backend
   ```
5. Lancer l'API et le front en même temps, depuis la racine :
   ```bash
   npm run dev
   ```
6. Ouvrir <http://localhost:5173> (l'API répond sur <http://localhost:3000>).

## Comptes de test

Mot de passe commun : `gsb123`

| Email | Rôle |
| --- | --- |
| bunisset@gsb.fr | visiteur |
| cottet@gsb.fr | visiteur |
| tusseau@gsb.fr | visiteur |
| lacombe@gsb.fr | comptable |

La connexion est limitée à 5 tentatives par quart d'heure (protection contre
les attaques par force brute).

## Architecture

```
 Navigateur
 ┌──────────────────────────────┐
 │  React (Vite), port 5173     │
 │  Login, Liste, Detail,       │
 │  ScanRecu, Stats             │
 └──────────────┬───────────────┘
                │  HTTP + JSON, jeton JWT dans l'en-tête Authorization
                ▼
 ┌──────────────────────────────┐
 │  API Express, port 3000      │
 │  routes → middlewares        │
 │  (requireAuth, requireRole)  │
 │  → contrôleurs → modèles     │
 └───────┬──────────────┬───────┘
         │ Mongoose     │ API S3 (lien signé 5 min)
         ▼              ▼
 ┌───────────────┐  ┌──────────────────────────┐
 │ MongoDB Atlas │  │ Supabase Storage         │
 │ visiteurs,    │  │ bucket « justificatifs » │
 │ fiches,       │  │ (photos des reçus)       │
 │ typesFrais    │  └──────────────────────────┘
 └───────────────┘
```

## Routes de l'API

Toutes les routes commencent par `/api/v1`. Sauf `POST /auth/login`, elles
demandent un jeton JWT valide.

| Verbe | Route | Rôle requis | Rôle de la route |
| --- | --- | --- | --- |
| POST | `/auth/login` | public | Connexion, renvoie le jeton JWT |
| GET | `/auth/me` | connecté | Profil de l'utilisateur connecté |
| GET | `/fiches` | visiteur ou comptable | Visiteur : ses fiches ; comptable : toutes |
| POST | `/fiches` | visiteur | Créer la fiche d'un mois |
| GET | `/fiches/:id` | propriétaire ou comptable | Détail d'une fiche |
| PUT | `/fiches/:id/forfait` | visiteur (propriétaire) | Saisir les quantités forfaitisées (fiche Créée) |
| POST | `/fiches/:id/lignes` | visiteur (propriétaire) | Ajouter un frais hors forfait (fiche Créée) |
| POST | `/fiches/:id/analyse` | visiteur (propriétaire) | Envoyer la photo d'un reçu : stockage S3 + OCR |
| GET | `/fiches/:id/justificatif?cle=…` | propriétaire ou comptable | Lien signé temporaire vers un reçu |
| PUT | `/fiches/:id/cloturer` | visiteur (propriétaire) | Clôturer la fiche (Créée → Clôturée) |
| PUT | `/fiches/:id/valider` | comptable | Valider la fiche (Clôturée → Validée) |
| GET | `/stats/par-type` | comptable | Total des frais forfaitisés par type (fiches validées et suivantes) |

`GET /api/health` (hors version) indique simplement que l'API répond.
