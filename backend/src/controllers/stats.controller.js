const Fiche = require("../models/fiche.model");
const asyncHandler = require("../utils/asyncHandler");
const { arrondir } = require("../services/calculs");
const { moisCourant, douzeDerniersMois } = require("../utils/mois");

// GET /stats/par-type : total des frais forfaitisés par type, sur les fiches validées ou plus
exports.parType = asyncHandler(async (req, res) => {
  const stats = await Fiche.aggregate([
    { $match: { etat: { $in: ["VA", "MP", "RB"] } } }, // 1. fiches validées, en paiement, remboursées
    { $unwind: "$lignesForfait" }, // 2. une ligne forfait = un document
    {
      $lookup: {
        // 3. jointure avec le barème
        from: "typesFrais",
        localField: "lignesForfait.codeType",
        foreignField: "code",
        as: "type",
      },
    },
    { $unwind: "$type" }, // 4. le tableau "type" devient un objet
    {
      $group: {
        // 5. regroupe par libellé et additionne quantité × tarif
        _id: "$type.libelle",
        total: { $sum: { $multiply: ["$lignesForfait.quantite", "$type.montant"] } },
      },
    },
    { $sort: { total: -1 } }, // 6. du plus gros au plus petit
  ]);

  res.json(stats);
});

// une barre de graphique vide, pour un mois sans fiche
const moisVide = (mois) => ({ mois, KM: 0, EF: 0, NUI: 0, REP: 0, HF: 0, total: 0 });

// GET /stats/visiteur : tableau de bord du visiteur connecté
exports.visiteur = asyncHandler(async (req, res) => {
  const fiches = await Fiche.find({ visiteur: req.user.id }).lean();
  const annee = moisCourant().slice(0, 4);

  // un point par mois sur les douze derniers mois, même sans fiche
  const parMois = douzeDerniersMois().map((m) => {
    const f = fiches.find((x) => x.mois === m);
    if (!f) return moisVide(m);
    return { mois: m, ...f.totaux.parType, HF: f.totaux.horsForfait, total: f.totaux.total, etat: f.etat };
  });

  const somme = (liste, champ) => arrondir(liste.reduce((s, f) => s + champ(f), 0));
  const enSaisie = fiches.filter((f) => f.etat === "CR");
  const enAttente = fiches.filter((f) => ["CL", "VA", "MP"].includes(f.etat));
  const remboursees = fiches.filter((f) => f.etat === "RB" && f.mois.startsWith(annee));

  res.json({
    parMois,
    indicateurs: {
      enSaisie: somme(enSaisie, (f) => f.totaux.total),
      enAttente: somme(enAttente, (f) => f.totaux.total),
      nbEnAttente: enAttente.length,
      rembourseAnnee: somme(remboursees, (f) => f.montantValide),
      annee,
    },
  });
});

// GET /stats/comptable : tableau de bord du comptable (tous les visiteurs)
exports.comptable = asyncHandler(async (req, res) => {
  const mois = douzeDerniersMois();
  const annee = moisCourant().slice(0, 4);

  const [agregatMois, agregatEtats, agregatVisiteurs] = await Promise.all([
    // montants par mois et par type de frais, sur douze mois
    Fiche.aggregate([
      { $match: { mois: { $gte: mois[0] } } },
      {
        $group: {
          _id: "$mois",
          KM: { $sum: "$totaux.parType.KM" },
          EF: { $sum: "$totaux.parType.EF" },
          NUI: { $sum: "$totaux.parType.NUI" },
          REP: { $sum: "$totaux.parType.REP" },
          HF: { $sum: "$totaux.horsForfait" },
          total: { $sum: "$totaux.total" },
        },
      },
    ]),
    // nombre de fiches et montant par état
    Fiche.aggregate([{ $group: { _id: "$etat", nb: { $sum: 1 }, montant: { $sum: "$totaux.total" } } }]),
    // les cinq visiteurs qui ont déclaré le plus de frais cette année
    Fiche.aggregate([
      { $match: { mois: { $regex: `^${annee}-` } } },
      { $group: { _id: "$visiteur", total: { $sum: "$totaux.total" }, nbFiches: { $sum: 1 } } },
      { $sort: { total: -1 } },
      { $limit: 5 },
      { $lookup: { from: "visiteurs", localField: "_id", foreignField: "_id", as: "visiteur" } },
      { $unwind: "$visiteur" },
    ]),
  ]);

  const parMois = mois.map((m) => {
    const a = agregatMois.find((x) => x._id === m);
    if (!a) return moisVide(m);
    return {
      mois: m,
      KM: arrondir(a.KM),
      EF: arrondir(a.EF),
      NUI: arrondir(a.NUI),
      REP: arrondir(a.REP),
      HF: arrondir(a.HF),
      total: arrondir(a.total),
    };
  });

  const parEtat = {};
  for (const etat of ["CR", "CL", "VA", "MP", "RB"]) {
    const a = agregatEtats.find((x) => x._id === etat);
    parEtat[etat] = { nb: a ? a.nb : 0, montant: a ? arrondir(a.montant) : 0 };
  }

  const parVisiteur = agregatVisiteurs.map((a) => ({
    id: a._id,
    nom: `${a.visiteur.prenom} ${a.visiteur.nom}`,
    ville: a.visiteur.ville,
    total: arrondir(a.total),
    nbFiches: a.nbFiches,
  }));

  res.json({ parMois, parEtat, parVisiteur, annee });
});
