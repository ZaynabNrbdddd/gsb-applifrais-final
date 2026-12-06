require("dotenv").config();
const bcrypt = require("bcryptjs");
const connectDB = require("./config/db");
const mongoose = require("mongoose");
const Visiteur = require("./models/visiteur.model");
const Fiche = require("./models/fiche.model");
const TypeFrais = require("./models/typeFrais.model");
const { calculerTotaux } = require("./services/calculs");
const { moisCourant, decalerMois } = require("./utils/mois");

async function seed() {
  await connectDB();

  // on repart de zéro
  await Fiche.deleteMany({});
  await Visiteur.deleteMany({});
  await TypeFrais.deleteMany({});

  // le barème
  await TypeFrais.insertMany([
    { code: "KM", libelle: "Frais kilométrique", montant: 0.62, unite: "km" },
    { code: "EF", libelle: "Forfait étape", montant: 110, unite: "jour" },
    { code: "NUI", libelle: "Nuitée hôtel", montant: 80, unite: "nuit" },
    { code: "REP", libelle: "Repas restaurant", montant: 25, unite: "repas" },
  ]);

  // les comptes de test, tous avec le mot de passe gsb123
  const hash = await bcrypt.hash("gsb123", 12);
  const [bunisset, cottet, tusseau, lacombe] = await Visiteur.insertMany([
    { nom: "Bunisset", prenom: "Denis", email: "bunisset@gsb.fr", motDePasseHash: hash, role: "visiteur", ville: "Lyon" },
    { nom: "Cottet", prenom: "Sylvain", email: "cottet@gsb.fr", motDePasseHash: hash, role: "visiteur", ville: "Grenoble" },
    { nom: "Tusseau", prenom: "Louis", email: "tusseau@gsb.fr", motDePasseHash: hash, role: "visiteur", ville: "Annecy" },
    { nom: "Lacombe", prenom: "Sylvie", email: "lacombe@gsb.fr", motDePasseHash: hash, role: "comptable" },
  ]);

  // les fiches sont datées par rapport au mois courant, pour que les tableaux de bord
  // (douze derniers mois) et la clôture de campagne aient toujours des données à montrer
  const M = (decalage) => decalerMois(moisCourant(), decalage);
  const jour = (decalage, j) => new Date(`${M(decalage)}-${String(j).padStart(2, "0")}`);
  const ORDRE = ["CR", "CL", "VA", "MP", "RB"];

  // construit une fiche dans l'état voulu, avec son historique et son montant validé
  function fiche(visiteur, decalage, etat, forfait, horsForfait = []) {
    const avance = ORDRE.indexOf(etat) >= 2; // validée ou plus : les dépenses ont été acceptées
    const f = {
      visiteur: visiteur._id,
      mois: M(decalage),
      etat,
      lignesForfait: Object.entries(forfait).map(([codeType, quantite]) => ({ codeType, quantite })),
      lignesHorsForfait: horsForfait.map((l) => ({ ...l, etat: l.etat || (avance ? "VA" : "EA") })),
      historiqueEtats: ORDRE.slice(0, ORDRE.indexOf(etat) + 1).map((e) => ({
        etat: e,
        par: ["CR", "CL"].includes(e) ? visiteur._id : lacombe._id,
      })),
    };
    if (avance) f.montantValide = calculerTotaux(f).total;
    return f;
  }

  await Fiche.insertMany([
    // Denis Bunisset : une fiche en cours, une clôturée à contrôler, et son historique
    fiche(bunisset, 0, "CR", { KM: 100, REP: 2 }, [
      { date: jour(0, 3), libelle: "Péage A7", montant: 12.3 },
      { date: jour(0, 4), libelle: "Parking gare", montant: 9 },
    ]),
    fiche(bunisset, -1, "CL", { KM: 300, REP: 8, NUI: 1 }, [
      { date: jour(-1, 12), libelle: "Train Paris", montant: 47.5 },
      { date: jour(-1, 14), libelle: "Taxi aéroport", montant: 32 },
    ]),
    fiche(bunisset, -2, "VA", { KM: 450, REP: 10, NUI: 3, EF: 1 }, [
      { date: jour(-2, 8), libelle: "Parking gare", montant: 18 },
    ]),
    fiche(bunisset, -3, "MP", { KM: 380, REP: 9, NUI: 2 }),
    fiche(bunisset, -4, "RB", { KM: 520, REP: 11, NUI: 2, EF: 1 }, [
      { date: jour(-4, 20), libelle: "Location salle", montant: 120 },
    ]),
    fiche(bunisset, -5, "RB", { KM: 410, REP: 7, NUI: 1 }),
    fiche(bunisset, -7, "RB", { KM: 300, REP: 6 }),
    fiche(bunisset, -8, "RB", { KM: 260, REP: 5, NUI: 1 }),

    // Sylvain Cottet : n'a pas encore créé sa fiche du mois,
    // et a oublié de clôturer celle du mois dernier (la clôture de campagne s'en charge)
    fiche(cottet, -1, "CR", { KM: 150, NUI: 2 }, [
      { date: jour(-1, 9), libelle: "Hôtel Lyon supplément", montant: 25 },
    ]),
    fiche(cottet, -2, "CL", { KM: 280, REP: 6, EF: 2 }, [
      { date: jour(-2, 15), libelle: "Billet de train", montant: 86 },
    ]),
    fiche(cottet, -3, "VA", { KM: 200, REP: 4 }),
    fiche(cottet, -4, "RB", { KM: 310, REP: 8, NUI: 2 }),
    fiche(cottet, -6, "RB", { KM: 240, REP: 5 }),

    // Louis Tusseau
    fiche(tusseau, 0, "CR", { KM: 60 }),
    fiche(tusseau, -1, "CL", { KM: 620, NUI: 4, REP: 12 }, [
      { date: jour(-1, 19), libelle: "Taxi Lyon", montant: 32.4 },
    ]),
    fiche(tusseau, -2, "RB", { KM: 500, NUI: 3, REP: 9, EF: 1 }),
    fiche(tusseau, -3, "RB", { KM: 450, REP: 8 }),
  ]);

  console.log("Jeu de test créé");
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error("Erreur :", err.message);
  process.exit(1);
});