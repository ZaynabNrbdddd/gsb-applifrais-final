require("dotenv").config();
const bcrypt = require("bcryptjs");
const connectDB = require("./config/db");
const mongoose = require("mongoose");
const Visiteur = require("./models/visiteur.model");
const Fiche = require("./models/fiche.model");
const TypeFrais = require("./models/typeFrais.model");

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
    { nom: "Bunisset", prenom: "Denis", email: "bunisset@gsb.fr", motDePasseHash: hash, role: "visiteur" },
    { nom: "Cottet", prenom: "Sylvain", email: "cottet@gsb.fr", motDePasseHash: hash, role: "visiteur" },
    { nom: "Tusseau", prenom: "Louis", email: "tusseau@gsb.fr", motDePasseHash: hash, role: "visiteur" },
    { nom: "Lacombe", prenom: "Sylvie", email: "lacombe@gsb.fr", motDePasseHash: hash, role: "comptable" },
  ]);

  // quelques fiches
  await Fiche.insertMany([
    {
      visiteur: bunisset._id,
      mois: "2026-05",
      etat: "CL",
      lignesForfait: [{ codeType: "KM", quantite: 300 }, { codeType: "REP", quantite: 8 }],
      lignesHorsForfait: [{ date: new Date("2026-05-12"), libelle: "Train Paris", montant: 47.5 }],
      historiqueEtats: [{ etat: "CR", par: bunisset._id }, { etat: "CL", par: bunisset._id }],
    },
    {
      visiteur: cottet._id,
      mois: "2026-05",
      etat: "CR",
      lignesForfait: [{ codeType: "NUI", quantite: 2 }],
      lignesHorsForfait: [],
      historiqueEtats: [{ etat: "CR", par: cottet._id }],
    },
    {
      visiteur: bunisset._id,
      mois: "2026-06",
      etat: "CR",
      lignesForfait: [{ codeType: "KM", quantite: 100 }],
      lignesHorsForfait: [{ date: new Date("2026-06-03"), libelle: "Péage A7", montant: 12.3 }],
      historiqueEtats: [{ etat: "CR", par: bunisset._id }],
    },
    // fiches validées : elles alimentent les statistiques
    {
      visiteur: bunisset._id,
      mois: "2026-04",
      etat: "VA",
      lignesForfait: [
        { codeType: "KM", quantite: 450 },
        { codeType: "REP", quantite: 10 },
        { codeType: "NUI", quantite: 3 },
        { codeType: "EF", quantite: 1 },
      ],
      lignesHorsForfait: [{ date: new Date("2026-04-08"), libelle: "Parking gare", montant: 18 }],
      historiqueEtats: [
        { etat: "CR", par: bunisset._id },
        { etat: "CL", par: bunisset._id },
        { etat: "VA", par: lacombe._id },
      ],
    },
    {
      visiteur: cottet._id,
      mois: "2026-04",
      etat: "VA",
      lignesForfait: [
        { codeType: "KM", quantite: 280 },
        { codeType: "REP", quantite: 6 },
        { codeType: "EF", quantite: 2 },
      ],
      lignesHorsForfait: [],
      historiqueEtats: [
        { etat: "CR", par: cottet._id },
        { etat: "CL", par: cottet._id },
        { etat: "VA", par: lacombe._id },
      ],
    },
    {
      visiteur: tusseau._id,
      mois: "2026-03",
      etat: "VA",
      lignesForfait: [
        { codeType: "KM", quantite: 620 },
        { codeType: "NUI", quantite: 4 },
        { codeType: "REP", quantite: 12 },
      ],
      lignesHorsForfait: [{ date: new Date("2026-03-19"), libelle: "Taxi Lyon", montant: 32.4 }],
      historiqueEtats: [
        { etat: "CR", par: tusseau._id },
        { etat: "CL", par: tusseau._id },
        { etat: "VA", par: lacombe._id },
      ],
    },
  ]);

  console.log("Jeu de test créé");
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error("Erreur :", err.message);
  process.exit(1);
});