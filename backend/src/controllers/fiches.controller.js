const mongoose = require("mongoose");
const { z } = require("zod");
const Fiche = require("../models/fiche.model");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");
const TypeFrais = require("../models/typeFrais.model");
const { envoyerCsv } = require("../services/csv");
const { ETATS, LIBELLE_ETAT, lirePagination, lireTri } = require("../utils/requete");

function assertId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("Identifiant invalide", 400);
  }
}

// GET /fiches : visiteur → SES fiches ; comptable → toutes
exports.lister = asyncHandler(async (req, res) => {
  const filtre = req.user.role === "comptable" ? {} : { visiteur: req.user.id };

  const fiches = await Fiche.find(filtre)
    .populate("visiteur", "nom prenom")
    .sort({ mois: -1 });

  res.json(fiches);
});

// GET /fiches/:id : contrôle de propriété (anti IDOR)
exports.lire = asyncHandler(async (req, res) => {
  assertId(req.params.id);

  const fiche = await Fiche.findById(req.params.id)
    .populate("visiteur", "nom prenom")
    .populate("historiqueEtats.par", "nom prenom role"); // pour le suivi des états
  if (!fiche) {
    throw new AppError("Fiche introuvable", 404);
  }

  if (req.user.role !== "comptable" && String(fiche.visiteur._id) !== req.user.id) {
    throw new AppError("Accès refusé", 403);
  }

  res.json(fiche);
});

// POST /fiches : le visiteur crée SA fiche du mois
exports.creer = asyncHandler(async (req, res) => {
  const { mois } = z
    .object({ mois: z.string().regex(/^\d{4}-\d{2}$/) })
    .parse(req.body);

  const fiche = await Fiche.create({
    visiteur: req.user.id,
    mois,
    etat: "CR",
    historiqueEtats: [{ etat: "CR", par: req.user.id }],
  });

  res.status(201).json(fiche);
});

// POST /fiches/:id/lignes : ajouter un frais hors forfait
exports.ajouterLigne = asyncHandler(async (req, res) => {
  assertId(req.params.id);

  const ilYaUnAn = new Date();
  ilYaUnAn.setFullYear(ilYaUnAn.getFullYear() - 1);

  const ligne = z
    .object({
      date: z.coerce
        .date()
        .refine((d) => d <= new Date(), "La date ne peut pas être dans le futur")
        .refine((d) => d >= ilYaUnAn, "Une dépense de plus d'un an n'est plus remboursable"),
      libelle: z.string().trim().min(3, "Le libellé doit faire au moins 3 caractères").max(100),
      montant: z.coerce.number().positive().max(10000, "Le montant ne peut pas dépasser 10 000 €"),
      justificatif: z.string().optional(),
    })
    .parse(req.body);

  const fiche = await Fiche.findById(req.params.id);
  if (!fiche) {
    throw new AppError("Fiche introuvable", 404);
  }
  if (String(fiche.visiteur) !== req.user.id) {
    throw new AppError("Accès refusé", 403);
  }
  if (fiche.etat !== "CR") {
    throw new AppError("Fiche non modifiable", 409);
  }

  fiche.lignesHorsForfait.push(ligne);
  await fiche.save();

  res.status(201).json(fiche);
});

// PUT /fiches/:id/forfait : le visiteur saisit les quantités forfaitisées
exports.saisirForfait = asyncHandler(async (req, res) => {
  assertId(req.params.id);

  const lignes = z
    .array(
      z.object({
        codeType: z.enum(["KM", "EF", "NUI", "REP"]),
        quantite: z.coerce.number().min(0),
      })
    )
    .parse(req.body);

  const fiche = await Fiche.findById(req.params.id);
  if (!fiche) {
    throw new AppError("Fiche introuvable", 404);
  }
  if (String(fiche.visiteur) !== req.user.id) {
    throw new AppError("Accès refusé", 403);
  }
  if (fiche.etat !== "CR") {
    throw new AppError("Fiche non modifiable", 409);
  }

  fiche.lignesForfait = lignes; // remplace toutes les lignes forfait
  await fiche.save();

  res.json(fiche);
});

// PUT /fiches/:id/cloturer : le visiteur clôture SA fiche (section 4.2)
exports.cloturer = asyncHandler(async (req, res) => {
  assertId(req.params.id);

  const fiche = await Fiche.findById(req.params.id);
  if (!fiche) {
    throw new AppError("Fiche introuvable", 404);
  }
  if (String(fiche.visiteur) !== req.user.id) {
    throw new AppError("Accès refusé", 403);
  }
  if (fiche.etat !== "CR") {
    throw new AppError("Seule une fiche créée peut être clôturée", 409);
  }
  if (fiche.total <= 0) {
    throw new AppError("Impossible de clôturer une fiche vide", 400);
  }

  fiche.etat = "CL";
  fiche.historiqueEtats.push({ etat: "CL", par: req.user.id });
  await fiche.save();

  res.json(fiche);
});

// PUT /fiches/:id/valider : le comptable valide une fiche clôturée
exports.valider = asyncHandler(async (req, res) => {
  assertId(req.params.id);

  const fiche = await Fiche.findById(req.params.id);
  if (!fiche) {
    throw new AppError("Fiche introuvable", 404);
  }
  if (fiche.etat !== "CL") {
    throw new AppError("Seule une fiche clôturée peut être validée", 409);
  }

  // les dépenses encore en attente sont acceptées d'office, les refusées ne comptent pas
  fiche.lignesHorsForfait.forEach((l) => {
    if (l.etat === "EA") l.etat = "VA";
  });
  fiche.montantValide = fiche.total; // le montant à rembourser est figé maintenant
  fiche.etat = "VA";
  fiche.historiqueEtats.push({ etat: "VA", par: req.user.id });
  await fiche.save();

  res.json(fiche);
});

// GET /fiches/referentiel : le barème des frais forfaitisés
exports.referentiel = asyncHandler(async (req, res) => {
  res.json(await TypeFrais.find().sort({ code: 1 }));
});

// GET /fiches/courante : la fiche en cours de saisie du visiteur connecté
exports.courante = asyncHandler(async (req, res) => {
  const fiche = await Fiche.findOne({ visiteur: req.user.id, etat: "CR" }).sort({ mois: -1 });
  if (!fiche) {
    throw new AppError("Aucune fiche en cours de saisie", 404);
  }
  res.json(fiche);
});

// filtre de l'historique du visiteur : ?annee=2026&etat=RB
function filtreHistorique(req) {
  const filtre = { visiteur: req.user.id };
  if (/^\d{4}$/.test(req.query.annee || "")) filtre.mois = { $regex: `^${req.query.annee}-` };
  if (ETATS.includes(req.query.etat)) filtre.etat = req.query.etat;
  return filtre;
}

// GET /fiches/historique?annee=&etat=&tri=&page=&limite= : ses fiches, filtrées et paginées
exports.historique = asyncHandler(async (req, res) => {
  const filtre = filtreHistorique(req);
  const { page, limite, aSauter } = lirePagination(req.query, 6);

  const [fiches, total, tousLesMois] = await Promise.all([
    Fiche.find(filtre).sort(lireTri(req.query.tri)).skip(aSauter).limit(limite),
    Fiche.countDocuments(filtre),
    Fiche.distinct("mois", { visiteur: req.user.id }),
  ]);

  // les années où le visiteur a des fiches alimentent le filtre « Année » de l'écran
  const annees = [...new Set(tousLesMois.map((m) => m.slice(0, 4)))].sort().reverse();

  res.json({ fiches, total, page, pages: Math.max(1, Math.ceil(total / limite)), annees });
});

// GET /fiches/export.csv?annee=&etat= : son historique filtré, pour Excel
exports.exporterCsv = asyncHandler(async (req, res) => {
  const fiches = await Fiche.find(filtreHistorique(req)).sort({ mois: -1 });
  envoyerCsv(
    res,
    "mes-fiches.csv",
    ["Mois", "État", "Forfait (€)", "Hors forfait (€)", "Total (€)", "Montant validé (€)"],
    fiches.map((f) => [
      f.mois,
      LIBELLE_ETAT[f.etat],
      f.totaux.forfait,
      f.totaux.horsForfait,
      f.totaux.total,
      f.montantValide,
    ])
  );
});

// DELETE /fiches/:id/lignes/:ligneId : le visiteur supprime une dépense hors forfait
exports.supprimerLigne = asyncHandler(async (req, res) => {
  assertId(req.params.id);
  assertId(req.params.ligneId);

  const fiche = await Fiche.findById(req.params.id);
  if (!fiche) {
    throw new AppError("Fiche introuvable", 404);
  }
  if (String(fiche.visiteur) !== req.user.id) {
    throw new AppError("Accès refusé", 403);
  }
  if (fiche.etat !== "CR") {
    throw new AppError("Fiche non modifiable", 409);
  }
  if (!fiche.lignesHorsForfait.id(req.params.ligneId)) {
    throw new AppError("Dépense introuvable", 404);
  }

  fiche.lignesHorsForfait.pull({ _id: req.params.ligneId });
  await fiche.save(); // les totaux sont recalculés par le modèle

  res.json(fiche);
});