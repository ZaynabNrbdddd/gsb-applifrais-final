# GSB AppliFrais

Application web qui permet aux **visiteurs médicaux** du laboratoire Galaxy Swiss Bourdin (GSB) de **déclarer leurs frais** chaque mois, et au **comptable** de les **contrôler, valider et rembourser**.

Projet réalisé seule dans le cadre du BTS SIO, option SLAM : interface React, API REST Node.js / Express, base MongoDB Atlas, photos des reçus dans Supabase Storage, lecture automatique des reçus avec Tesseract.

![Tableau de bord du visiteur](docs/captures/03-tableau-de-bord-visiteur.png)

> **Vidéo de démonstration (8 min 20) :** voir le début de la partie [3. Mode d'emploi](#3-mode-demploi).

| Je veux... | Aller à |
| --- | --- |
| Comprendre ce que fait l'application | [1. L'application en bref](#1-lapplication-en-bref) |
| La lancer sur mon poste | [2. Installer et lancer](#2-installer-et-lancer) |
| Savoir m'en servir | [3. Mode d'emploi](#3-mode-demploi) |
| Comprendre comment elle est construite | [4. Comment elle est construite](#4-comment-elle-est-construite) |
| Voir les évolutions de décembre | [5. Évolutions réalisées](#5-évolutions-réalisées) |

---

## 1. L'application en bref

| Besoin | Ce que fait l'application |
| --- | --- |
| Accès réservé | Connexion par email et mot de passe (haché avec **bcrypt**), puis **jeton JWT** valable 8 h. Deux rôles : visiteur et comptable |
| Déclarer ses frais du mois | **Frais forfaitisés** (kilomètres, repas, nuitées, forfaits étape) calculés avec un barème, et **frais hors forfait** au montant réel |
| Ne pas tout recopier | **Scan d'un reçu** : la photo est stockée et l'OCR **propose** le montant, que le visiteur vérifie |
| Suivre ses remboursements | **Tableau de bord** du visiteur, historique filtrable, export CSV, **suivi** de chaque fiche (qui a fait quoi, et quand) |
| Contrôler | Le comptable **valide, refuse (avec un motif) ou reporte** chaque dépense, puis valide la fiche |
| Payer | Mise en paiement, puis remboursement : **5 états** de la création au remboursement |
| Piloter | **Tableau de bord** du comptable, **campagne de clôture** des fiches oubliées, **statistiques** par type de frais |

| Composant | Technologie |
| --- | --- |
| Interface | React 19, Vite, React Router |
| API | Node.js, Express 5, Zod (validation des données), jsonwebtoken et bcryptjs (authentification), Helmet et express-rate-limit (sécurité) |
| Base de données | MongoDB Atlas (base dans le cloud), via Mongoose |
| Stockage des reçus | Supabase Storage, via son API compatible S3 (`@aws-sdk/client-s3`) |
| Lecture des reçus (OCR) | tesseract.js, en français |
| Outils | Visual Studio Code, Git et GitHub |

---

## 2. Installer et lancer

### Ce qu'il faut sur le poste

**Node.js 22** (ou 20.19 minimum), un compte gratuit **MongoDB Atlas** et un projet gratuit **Supabase**. Aucune base n'est à installer sur le poste : MongoDB et le stockage des reçus sont dans le cloud.

### Les 6 étapes

**1. Récupérer le projet**

```bash
git clone https://github.com/ZaynabNrbdddd/gsb-applifrais-final.git
cd gsb-applifrais-final
```

**2. Configurer l'API**

Copier `backend/.env.example` en `backend/.env`, puis le remplir. Ce fichier contient des secrets : il n'est **jamais** envoyé sur GitHub (seul le modèle vide l'est).

| Variable | Où trouver la valeur |
| --- | --- |
| `MONGODB_URI` | MongoDB Atlas, bouton **Connect** du cluster, puis **Drivers** : chaîne `mongodb+srv://...`. Penser à autoriser son adresse IP dans **Network Access** |
| `JWT_SECRET` | Une longue phrase secrète au choix : elle sert à signer les jetons de connexion |
| `PORT` | `3000` |
| `CLIENT_URL` | `http://localhost:5173` (adresse du front, la seule autorisée à appeler l'API) |
| `S3_ENDPOINT` | Supabase, **Project Settings**, **Storage**, partie **S3 Connection** : adresse qui finit par `/storage/v1/s3` |
| `S3_REGION` | La région du projet Supabase, affichée au même endroit |
| `S3_KEY`, `S3_SECRET` | Une clé d'accès S3 créée au même endroit (**New access key**) |
| `S3_BUCKET` | Le nom du bucket créé dans **Storage** pour les reçus, par exemple `justificatifs` |

**3. Indiquer au front l'adresse de l'API**

Créer le fichier `frontend/.env` :

```
VITE_API_URL=http://localhost:3000/api/v1
```

**4. Installer les dépendances**, dans les trois dossiers :

```bash
npm install
npm install --prefix backend
npm install --prefix frontend
```

**5. Créer le jeu de test**

```bash
npm run seed --prefix backend
```

Cette commande **efface** puis recrée les comptes, le barème et les fiches. Les fiches sont datées par rapport au **mois en cours**, pour que les tableaux de bord aient toujours douze mois de données.

**6. Lancer l'application**, depuis la racine :

```bash
npm run dev
```

Cette commande démarre l'API (<http://localhost:3000>) et le front (<http://localhost:5173>) en même temps. Ouvrir <http://localhost:5173>.

### Comptes de test

Mot de passe commun : `gsb123`

| Email | Nom | Rôle | Ce qu'il y a dans le jeu de test |
| --- | --- | --- | --- |
| `bunisset@gsb.fr` | Denis Bunisset | visiteur | Une fiche en cours ce mois-ci, une clôturée le mois dernier, et un historique dans tous les états |
| `cottet@gsb.fr` | Sylvain Cottet | visiteur | A **oublié de clôturer** sa fiche du mois dernier : c'est elle que la campagne de clôture traite |
| `tusseau@gsb.fr` | Louis Tusseau | visiteur | Une fiche en cours et une fiche clôturée à contrôler |
| `lacombe@gsb.fr` | Sylvie Lacombe | comptable | Voit et contrôle les fiches de tous les visiteurs |

Pour tester le scan, une photo de ticket est fournie : [`docs/recu-exemple.jpg`](docs/recu-exemple.jpg).

<details>
<summary><b>Si quelque chose ne marche pas</b></summary>

| Ce que je vois | Cause | Solution |
| --- | --- | --- |
| L'API s'arrête avec `MongoServerSelectionError` | L'adresse IP du poste n'est pas autorisée dans Atlas, ou `MONGODB_URI` est fausse | Atlas, **Network Access**, ajouter son adresse IP, puis vérifier la chaîne de connexion |
| Le navigateur affiche une erreur **CORS** | `CLIENT_URL` ne correspond pas à l'adresse du front | Mettre `CLIENT_URL=http://localhost:5173` et relancer |
| « Identifiants invalides » avec un compte de test | Le jeu de test n'a pas été créé | `npm run seed --prefix backend` |
| « Trop de tentatives » à la connexion | 5 essais ratés en 15 minutes | Attendre 15 minutes, ou relancer l'API |
| Renvoyé sans cesse vers la connexion | Le jeton a expiré (8 h) ou `JWT_SECRET` a changé | Se reconnecter |
| Le scan d'un reçu échoue | Accès Supabase incorrects ou bucket absent | Vérifier les cinq variables `S3_...` et le nom du bucket |
| « port 3000 is already in use » | Une autre application utilise le port | Fermer l'autre application, ou changer `PORT` (et `VITE_API_URL`) |

</details>

---

## 3. Mode d'emploi

### La démonstration en vidéo

[![Voir la démonstration](docs/video-apercu.png)](https://youtu.be/GSS0yiEEEQ0)

*Cliquer sur l'image pour lancer la vidéo sur YouTube (8 min 20, sous-titrée). Le détail de chaque écran est écrit juste en dessous.*

### Écran par écran

Les menus changent selon le rôle de la personne connectée.

```mermaid
flowchart LR
    L[Connexion] --> MF

    subgraph Visiteur
        MF[Mes fiches] --- TV[Tableau de bord]
        TV --- MA[Ma fiche du mois]
        MF -- Ouvrir --> DV[Détail d'une fiche<br/>saisie, scan, clôture]
        MA --> DV
    end

    L --> TF

    subgraph Comptable
        TF[Toutes les fiches] --- TC[Tableau de bord<br/>et campagne]
        TC --- ST[Statistiques]
        TF -- Ouvrir --> DC[Détail d'une fiche<br/>contrôle, validation, paiement]
    end
```

### Côté visiteur

#### 3.1 Se connecter

Saisir son **email** et son **mot de passe**, puis **Se connecter**. Si les identifiants sont faux, le message « Identifiants invalides » s'affiche : il est volontairement le même quel que soit le champ faux, pour ne pas révéler si un email existe.

![Connexion](docs/captures/01-connexion.png)

#### 3.2 Mes fiches

Une ligne par mois, avec l'**état** de la fiche et son **total**. Le visiteur ne voit que ses propres fiches.

On peut **filtrer** par état ou par année, **trier** par mois ou par montant, passer d'une page à l'autre (6 fiches par page), et **exporter en CSV** la liste filtrée pour l'ouvrir dans Excel. Le champ du haut et **Nouvelle fiche** créent la fiche d'un mois : une seule fiche par mois est possible.

![Mes fiches](docs/captures/02-mes-fiches.png)

#### 3.3 Tableau de bord

Trois indicateurs : ce qui est **en cours de saisie**, **en attente de remboursement**, et **remboursé cette année**. Le graphique montre les frais des **douze derniers mois**, par type de frais.

![Tableau de bord du visiteur](docs/captures/03-tableau-de-bord-visiteur.png)

#### 3.4 Ma fiche du mois

Ouvre directement la fiche en cours. En haut : l'état, le total, un **rappel de la date limite de clôture** (le 10 du mois suivant, après quoi le comptable clôture d'office), et un **récapitulatif** par type de frais.

![Ma fiche du mois](docs/captures/04-ma-fiche-du-mois.png)

#### 3.5 Saisir ses frais

**Frais forfaitisés** (à gauche) : on saisit des **quantités**, le prix vient du barème, puis **Enregistrer**. Tant que ce n'est pas enregistré, l'écran le signale et la clôture est bloquée.

| Type de frais | Unité | Tarif |
| --- | --- | --- |
| Frais kilométrique | km | 0,62 € |
| Repas restaurant | repas | 25 € |
| Nuitée hôtel | nuit | 80 € |
| Forfait étape | jour | 110 € |

**Frais hors forfait** (à droite) : date, libellé et montant réel, puis **+ Ajouter**. L'API refuse une date dans le futur ou de plus d'un an, un libellé de moins de 3 ou plus de 100 caractères, et un montant de plus de 10 000 €. **Supprimer** retire une dépense tant que la fiche est en saisie.

![Saisie des frais](docs/captures/05-saisie-des-frais.png)

#### 3.6 Scanner un reçu

**Scanner un reçu**, puis choisir la photo du ticket :

1. la photo est rangée dans Supabase Storage ;
2. Tesseract lit le texte et **propose** le plus grand montant trouvé (en général le total) ;
3. l'écran affiche la photo, la proposition et un **taux de confiance** de lecture ;
4. le visiteur vérifie, complète la date et le libellé (en orange), puis **Confirmer le frais**.

Rien n'est enregistré sans cette confirmation : la lecture automatique peut se tromper. Le frais garde ensuite un lien **Voir le reçu**.

![Scan d'un reçu](docs/captures/06-scan-recu.png)

#### 3.7 Clôturer la fiche

**Clôturer la fiche**, puis confirmer. Une fiche vide ne peut pas être clôturée. Une fois clôturée, elle n'est plus modifiable et part chez le comptable. Le **suivi** en bas de page indique chaque étape, qui l'a faite et quand.

![Fiche clôturée](docs/captures/07-fiche-cloturee.png)

### Côté comptable

#### 3.8 Tableau de bord et campagne de clôture

Trois indicateurs (**à contrôler**, **à mettre en paiement**, **en cours de paiement**), les frais de tous les visiteurs sur douze mois, le **nombre de fiches par état** et les **visiteurs qui déclarent le plus** dans l'année.

**Lancer la campagne** clôture d'office les fiches des mois passés restées en saisie. La fiche du mois en cours n'est jamais touchée.

![Tableau de bord du comptable](docs/captures/08-tableau-de-bord-comptable.png)

#### 3.9 Toutes les fiches

Les fiches de tous les visiteurs, avec **recherche par nom**, filtre par **état** et par **mois**, tri, pagination (8 par page) et **export CSV**. Les boutons **Valider** et **Mettre en paiement** sont directement dans le tableau.

![Toutes les fiches](docs/captures/09-toutes-les-fiches.png)

#### 3.10 Contrôler les dépenses une par une

Sur une fiche clôturée, chaque frais hors forfait a trois actions :

| Action | Effet |
| --- | --- |
| **Valider** | La dépense est acceptée |
| **Refuser** | Un **motif** est obligatoire (3 caractères minimum). Il s'affiche pour le visiteur, et la dépense ne compte plus dans le total |
| **Reporter au mois suivant** | La dépense part sur la fiche du mois suivant, créée si elle n'existe pas. Impossible si cette fiche est déjà clôturée |

**Voir le reçu** ouvre la photo par un lien sécurisé valable 5 minutes.

![Contrôle des dépenses](docs/captures/10-controle-des-depenses.png)

#### 3.11 Valider, mettre en paiement, rembourser

**Valider la fiche** accepte les dépenses encore en attente et **fige le montant validé**. Ensuite **Mettre en paiement**, puis **Marquer remboursée**. Chaque action demande une confirmation et s'ajoute au suivi.

![Fiche remboursée](docs/captures/11-fiche-remboursee.png)

#### 3.12 Statistiques

Le total dépensé par type de frais forfaitisé, sur les fiches validées, mises en paiement ou remboursées.

![Statistiques](docs/captures/12-statistiques.png)

#### Scénario de démonstration (5 minutes)

1. Se connecter avec `bunisset@gsb.fr` / `gsb123`, ouvrir **Ma fiche du mois**.
2. Passer les kilomètres à 240, ajouter une nuitée, **Enregistrer** : le total change.
3. **Scanner un reçu** avec `docs/recu-exemple.jpg` : 23,50 € est proposé. Compléter, confirmer, puis **Clôturer la fiche**.
4. Se reconnecter avec `lacombe@gsb.fr`. **Tableau de bord**, **Lancer la campagne** : la fiche oubliée de Sylvain Cottet est clôturée.
5. **Fiches**, chercher « Bunisset », ouvrir la fiche du mois : valider le déjeuner, refuser une dépense avec un motif, reporter le péage.
6. **Valider la fiche**, **Mettre en paiement**, **Marquer remboursée** : le suivi affiche les 5 étapes.

---

## 4. Comment elle est construite

### 4.1 Architecture

L'application est découpée en trois parties : l'interface dans le navigateur, l'API sur le serveur, et les services dans le cloud.

```mermaid
flowchart LR
    R["<b>Interface React</b><br/>(Vite, port 5173)"]
    A["<b>API REST Express</b><br/>(port 3000)<br/>routes, middlewares,<br/>contrôleurs, modèles"]
    M[("<b>MongoDB Atlas</b><br/>visiteurs, fiches,<br/>typesFrais")]
    S[("<b>Supabase Storage</b><br/>photos des reçus")]
    T["<b>Tesseract.js</b><br/>lecture des reçus"]
    R -- "HTTP + JSON<br/>jeton JWT" --> A
    A -- Mongoose --> M
    A -- "API S3<br/>lien signé 5 min" --> S
    A --> T
```

Chaque requête traverse l'API toujours dans le même ordre :

```mermaid
flowchart LR
    Q[Requête] --> RT[Route]
    RT --> AU["requireAuth<br/>jeton valide ?"]
    AU --> RO["requireRole<br/>bon rôle ?"]
    RO --> CT["Contrôleur<br/>validation Zod,<br/>règles métier"]
    CT --> MO[Modèle Mongoose] --> DB[(MongoDB)]
    CT -. erreur .-> EH["errorHandler<br/>réponse JSON claire"]
```

| Couche | Rôle | Exemple |
| --- | --- | --- |
| **Route** | Associer une adresse et un verbe HTTP à un contrôleur | `PUT /fiches/:id/cloturer` appelle `cloturer` |
| **Middleware** | Vérifier le jeton et le rôle avant d'aller plus loin | `requireRole("comptable")` sur tout `/comptable` |
| **Contrôleur** | Valider les données reçues et appliquer les règles métier | `cloturer` refuse une fiche vide ou déjà clôturée |
| **Modèle** | Décrire un document MongoDB et recalculer les totaux | `Fiche` recalcule ses totaux avant chaque enregistrement |
| **Service** | Code réutilisable | `calculs.js` (totaux), `stockage.js` (Supabase), `csv.js` (export) |

<details>
<summary><b>Organisation des dossiers</b></summary>

```
gsb-applifrais-final/
├── package.json            npm run dev : lance l'API et le front ensemble
├── docs/                   vidéo de démonstration, captures, reçu d'exemple
├── backend/
│   ├── .env.example        modèle des variables d'environnement (vide)
│   └── src/
│       ├── server.js       démarrage : connexion MongoDB puis écoute du port
│       ├── app.js          Express : Helmet, CORS, JSON, routes, gestion des erreurs
│       ├── seed.js         jeu de test daté par rapport au mois en cours
│       ├── config/         db.js, s3.js (client Supabase), bareme.js
│       ├── routes/         auth, fiches, comptable, stats
│       ├── middlewares/    auth.js (requireAuth, requireRole), errorHandler.js
│       ├── controllers/    auth, fiches, comptable, ocr, stats
│       ├── models/         visiteur, fiche, typeFrais
│       ├── services/       calculs.js, csv.js, stockage.js
│       └── utils/          AppError, asyncHandler, mois.js, requete.js
└── frontend/src/
    ├── main.jsx            routes de l'application, pages protégées
    ├── services/api.js     tous les appels à l'API, jeton, export CSV
    └── components/         Login, Layout, Liste, Detail, ScanRecu, MaFiche,
                            TableauDeBord (Visiteur, Comptable), GraphiqueMois,
                            Bandelette, Pagination, Stats, NotFound
```
</details>

### 4.2 Les données

MongoDB est une base **orientée documents** : une fiche contient directement ses lignes de frais et l'historique de ses états, au lieu de les répartir dans plusieurs tables comme en SQL. On lit une fiche complète en une seule requête.

```mermaid
classDiagram
    direction LR
    class Visiteur {
        ObjectId _id
        String nom
        String prenom
        String email (unique)
        String motDePasseHash
        String role : visiteur | comptable
        String ville
    }
    class Fiche {
        ObjectId visiteur
        String mois : AAAA-MM
        String etat : CR | CL | VA | MP | RB
        Totaux totaux
        Number montantValide
        Number schemaVersion
    }
    class LigneForfait {
        String codeType : KM | EF | NUI | REP
        Number quantite
    }
    class LigneHorsForfait {
        Date date
        String libelle
        Number montant
        String justificatif (clé du reçu)
        String etat : EA | VA | RE
        String motifRefus
        String reporteeDepuis
    }
    class Evenement {
        String etat
        ObjectId par
        Date date
    }
    class TypeFrais {
        String code (unique)
        String libelle
        Number montant
        String unite
    }
    Visiteur "1" --> "0..*" Fiche : déclare
    Fiche *-- "0..*" LigneForfait
    Fiche *-- "0..*" LigneHorsForfait
    Fiche *-- "1..*" Evenement : historiqueEtats
    LigneForfait ..> TypeFrais : codeType
```

| Choix | Pourquoi |
| --- | --- |
| Lignes et historique **dans** la fiche | Ils n'existent pas sans elle : on les lit et on les enregistre toujours ensemble |
| Index **unique** sur (visiteur, mois) | La base elle-même empêche deux fiches pour le même mois |
| Index sur (état, mois) | Les recherches du comptable par état restent rapides |
| Totaux **enregistrés** dans la fiche | Recalculés avant chaque enregistrement : les listes et les statistiques n'ont rien à recalculer |
| Montant validé **figé** à la validation | Le montant à rembourser ne change plus après le contrôle |
| `schemaVersion` | Permet de faire évoluer la structure des fiches sans casser les anciennes |
| Seule la **clé** du reçu en base | La photo reste dans Supabase Storage, la base reste légère |

Les statistiques par type de frais sont calculées directement par MongoDB avec un **pipeline d'agrégation** : il garde les fiches validées, sépare chaque ligne de frais, la relie au barème avec `$lookup`, multiplie la quantité par le tarif, puis regroupe par type avec `$group`.

### 4.3 Le cycle de vie d'une fiche

```mermaid
stateDiagram-v2
    direction LR
    [*] --> CR : le visiteur crée la fiche
    CR --> CL : le visiteur clôture<br/>ou campagne de clôture
    CL --> VA : le comptable valide<br/>(montant figé)
    VA --> MP : mise en paiement
    MP --> RB : remboursement
    RB --> [*]
    CR : Créée
    CL : Clôturée
    VA : Validée
    MP : Mise en paiement
    RB : Remboursée
```

Pendant que la fiche est clôturée, chaque frais hors forfait a son propre état : **en attente**, **validé** ou **refusé**, ou bien il est **reporté** sur la fiche du mois suivant. Chaque passage d'un état à l'autre est vérifié par l'API (sinon erreur 409) et ajouté à l'historique.

### 4.4 Exemple : ce qui se passe quand on scanne un reçu

```mermaid
sequenceDiagram
    actor V as Visiteur
    participant F as Interface React
    participant A as API Express
    participant S as Supabase Storage
    participant T as Tesseract

    V->>F: choisit la photo du reçu
    F->>A: POST /fiches/:id/analyse (photo, 5 Mo max)
    A->>A: jeton valide ? fiche à lui ?
    A->>S: dépose la photo
    S-->>A: clé du fichier
    A->>T: lit le texte (français)
    T-->>A: texte + confiance
    A-->>F: montant proposé, clé, confiance
    F-->>V: proposition à vérifier
    V->>F: complète et confirme
    F->>A: POST /fiches/:id/lignes
    A-->>F: fiche avec ses totaux recalculés
```

### 4.5 Routes de l'API

<details>
<summary><b>Les 25 routes</b> (toutes commencent par <code>/api/v1</code> ; sauf la connexion, elles demandent un jeton JWT)</summary>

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
| POST | `/fiches/:id/analyse` | visiteur (propriétaire) | Envoyer la photo d'un reçu : stockage + OCR |
| GET | `/fiches/:id/justificatif?cle=…` | propriétaire ou comptable | Lien signé temporaire vers un reçu |
| PUT | `/fiches/:id/cloturer` | visiteur (propriétaire) | Clôturer la fiche (Créée → Clôturée) |
| PUT | `/fiches/:id/valider` | comptable | Valider la fiche (Clôturée → Validée), fige le montant validé |
| GET | `/comptable/fiches?etat=&mois=&recherche=&tri=&page=` | comptable | Toutes les fiches, filtrées, triées et paginées |
| GET | `/comptable/fiches/export.csv` | comptable | Export CSV (mêmes filtres) |
| PUT | `/comptable/fiches/:id/lignes/:ligneId` | comptable | Décision sur une dépense : `VA` valider, `RE` refuser (motif obligatoire), `RP` reporter |
| PUT | `/comptable/fiches/:id/mettre-en-paiement` | comptable | Validée → Mise en paiement |
| PUT | `/comptable/fiches/:id/rembourser` | comptable | Mise en paiement → Remboursée |
| POST | `/comptable/cloture-campagne` | comptable | Clôture les fiches Créées des mois passés |
| GET | `/stats/visiteur` | visiteur | Ses indicateurs et ses frais sur douze mois |
| GET | `/stats/comptable` | comptable | Frais sur douze mois, fiches par état, visiteurs qui déclarent le plus |
| GET | `/stats/par-type` | comptable | Total des frais forfaitisés par type |

Codes de réponse : **400** données invalides (le détail des champs en erreur est renvoyé), **401** pas connecté ou jeton expiré, **403** mauvais rôle ou fiche d'un autre, **404** introuvable, **409** conflit (fiche déjà existante pour ce mois, ou mauvais état pour l'action).
</details>

### 4.6 Choix technique : Supabase plutôt qu'Amazon S3

Le TP prévoyait Amazon S3 pour les photos des reçus. AWS demandait une carte bancaire et ses crédits gratuits expiraient avant mon examen. J'ai donc choisi **Supabase Storage**, qui est compatible avec l'API S3 : le code utilise le même SDK (`@aws-sdk/client-s3`), et seule l'adresse du service change dans le fichier `.env`. Revenir à Amazon S3 ne demanderait aucune modification du code.

---

## 5. Évolutions réalisées

Après la première version (saisie, scan, clôture, validation, statistiques), j'ai fait évoluer l'application existante en décembre 2026.

| Évolution | Ce qui a changé dans le code |
| --- | --- |
| **Contrôle dépense par dépense** | Champs `etat`, `motifRefus` et `reporteeDepuis` sur chaque frais hors forfait ; route `PUT /comptable/fiches/:id/lignes/:ligneId` ; une dépense refusée ne compte plus dans le total |
| **Suivi du paiement** | États **Mise en paiement** et **Remboursée** ; routes `mettre-en-paiement` et `rembourser` ; champ `montantValide` figé à la validation |
| **Campagne de clôture** | Route `POST /comptable/cloture-campagne` ; rappel de la date limite sur la fiche du visiteur |
| **Tableaux de bord** | Routes `/stats/visiteur` et `/stats/comptable` ; composants `TableauVisiteur`, `TableauComptable` et `GraphiqueMois` |
| **Ma fiche du mois** | Route `GET /fiches/courante` et composant `MaFiche` |
| **Listes filtrables** | Filtres, tri et pagination (`utils/requete.js`), export CSV lisible par Excel en français (`services/csv.js`) |
| **Suppression d'une dépense** | Route `DELETE /fiches/:id/lignes/:ligneId`, tant que la fiche est en saisie |
| **Totaux enregistrés** | Calcul dans `services/calculs.js`, appelé par le modèle avant chaque enregistrement ; `Bandelette` affiche le récapitulatif |
| **Affichage sur téléphone** | Styles adaptés aux petits écrans |

---

## 6. Sécurité et fiabilité

| Risque | Ce qui est en place |
| --- | --- |
| Vol des mots de passe (OWASP A02) | Mots de passe **hachés avec bcrypt** (coût 12), jamais stockés en clair |
| Accès sans être connecté (OWASP A07) | Toutes les routes sauf la connexion exigent un **jeton JWT** signé, qui expire au bout de 8 h |
| Attaque par force brute | **5 essais ratés maximum** par quart d'heure sur la connexion |
| Deviner si un email existe | Même message d'erreur quel que soit le champ faux |
| Visiteur qui fait une action de comptable (OWASP A01) | Middleware **requireRole** (sinon erreur 403) |
| Visiteur qui lit la fiche d'un autre en changeant l'identifiant dans l'adresse (IDOR) | **Contrôle de propriété** dans chaque contrôleur |
| Données invalides ou injection (OWASP A03) | **Validation Zod** de tout ce qui arrive dans l'API, identifiants vérifiés, recherche échappée avant d'être utilisée |
| Accès direct aux photos des reçus | Lien **signé valable 5 minutes**, et la clé demandée doit appartenir à la fiche |
| Fichier envoyé trop lourd | Photo limitée à 5 Mo |
| Appels depuis un autre site | **CORS** limité à l'adresse du front |
| En-têtes HTTP faibles | **Helmet** |
| Secrets publiés sur GitHub | Accès dans `backend/.env`, ignoré par Git ; seul le modèle vide est versionné |
| Doublons et états incohérents | Index unique (visiteur, mois) ; chaque changement d'état est vérifié (erreur 409 sinon) |
| Montant qui change après validation | Montant validé **figé** par le comptable |
