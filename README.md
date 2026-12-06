# GSB AppliFrais

Application web de gestion des **notes de frais** des visiteurs médicaux du
laboratoire Galaxy Swiss Bourdin (projet BTS SIO, spécialité SLAM).

- Le **visiteur** crée sa fiche du mois, saisit ses frais forfaitisés
  (kilomètres, repas, nuitées, forfaits étape) et ses frais hors forfait, peut
  **scanner un reçu** (l'OCR propose le montant), puis clôture sa fiche. Il
  dispose d'un **tableau de bord** (indicateurs et graphique sur douze mois),
  d'un raccourci « Ma fiche du mois », d'un historique filtrable et paginé,
  exportable en CSV, et suit chaque fiche (qui a fait quoi, et quand).
- Le **comptable** contrôle les fiches clôturées dépense par dépense (valider,
  refuser avec un motif, reporter au mois suivant), valide la fiche, la met en
  paiement puis la marque remboursée. Il cherche une fiche par visiteur, mois
  ou état, exporte en CSV, lance la **campagne de clôture** des fiches oubliées
  et consulte son tableau de bord et les **statistiques**.

Cycle de vie d'une fiche : Créée → Clôturée → Validée → Mise en paiement →
Remboursée.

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

La connexion est limitée à 5 tentatives **échouées** par quart d'heure
(protection contre les attaques par force brute).

Le jeu de test est calculé à partir du **mois en cours** : il y a toujours une
fiche Créée ce mois-ci, des fiches Clôturées à contrôler le mois dernier, puis
des fiches Validées, Mises en paiement et Remboursées plus anciennes.
Sylvain Cottet a oublié de clôturer sa fiche du mois dernier : c'est elle que
la campagne de clôture traite.

## Architecture

```
 Navigateur
 ┌──────────────────────────────┐
 │  React (Vite), port 5173     │
 │  Login, TableauDeBord,       │
 │  MaFiche, Liste, Detail,     │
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
| GET | `/fiches/referentiel` | connecté | Types de frais forfaitisés et leurs tarifs |
| GET | `/fiches/courante` | visiteur | Fiche du mois en cours (404 s'il n'y en a pas) |
| GET | `/fiches/historique?etat=&annee=&tri=&page=` | visiteur | Ses fiches, filtrées, triées et paginées |
| GET | `/fiches/export.csv` | visiteur | Export CSV de ses fiches (mêmes filtres) |
| GET | `/fiches/:id` | propriétaire ou comptable | Détail d'une fiche et son suivi |
| PUT | `/fiches/:id/forfait` | visiteur (propriétaire) | Saisir les quantités forfaitisées (fiche Créée) |
| POST | `/fiches/:id/lignes` | visiteur (propriétaire) | Ajouter un frais hors forfait (fiche Créée) |
| DELETE | `/fiches/:id/lignes/:ligneId` | visiteur (propriétaire) | Supprimer un frais hors forfait (fiche Créée) |
| POST | `/fiches/:id/analyse` | visiteur (propriétaire) | Envoyer la photo d'un reçu : stockage S3 + OCR |
| GET | `/fiches/:id/justificatif?cle=…` | propriétaire ou comptable | Lien signé temporaire vers un reçu |
| PUT | `/fiches/:id/cloturer` | visiteur (propriétaire) | Clôturer la fiche (Créée → Clôturée) |
| PUT | `/fiches/:id/valider` | comptable | Valider la fiche (Clôturée → Validée), calcule le montant validé |
| GET | `/comptable/fiches?etat=&mois=&recherche=&tri=&page=` | comptable | Toutes les fiches, filtrées, triées et paginées |
| GET | `/comptable/fiches/export.csv` | comptable | Export CSV (mêmes filtres) |
| PUT | `/comptable/fiches/:id/lignes/:ligneId` | comptable | Décision sur une dépense : `VA` valider, `RE` refuser (motif obligatoire), `RP` reporter au mois suivant |
| PUT | `/comptable/fiches/:id/mettre-en-paiement` | comptable | Validée → Mise en paiement |
| PUT | `/comptable/fiches/:id/rembourser` | comptable | Mise en paiement → Remboursée |
| POST | `/comptable/cloture-campagne` | comptable | Clôture les fiches Créées des mois passés |
| GET | `/stats/visiteur` | visiteur | Ses indicateurs et ses frais sur douze mois |
| GET | `/stats/comptable` | comptable | Frais sur douze mois, fiches par état, visiteurs qui déclarent le plus |
| GET | `/stats/par-type` | comptable | Total des frais forfaitisés par type (fiches validées et suivantes) |

`GET /api/health` (hors version) indique simplement que l'API répond.

## Règles de gestion vérifiées par l'API

- Un frais hors forfait doit être daté d'au plus un an et pas dans le futur,
  avoir un libellé de 3 à 100 caractères et un montant entre 0 et 10 000 €.
- On ne peut pas clôturer une fiche vide.
- Un refus demande un motif ; une dépense refusée ne compte pas dans le total.
- Un report n'est possible que si la fiche du mois suivant est encore Créée
  (elle est créée si elle n'existe pas).
- Les totaux sont recalculés et enregistrés à chaque sauvegarde de la fiche.
