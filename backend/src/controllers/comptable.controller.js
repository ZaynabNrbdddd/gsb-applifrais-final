const mongoose = require("mongoose");
const { z } = require("zod");
const Fiche = require("../models/fiche.model");
const Visiteur = require("../models/visiteur.model");
const asyncHandler = require("../utils/asyncHandler");
const AppError = require("../utils/AppError");
const { envoyerCsv } = require("../services/csv");
const { moisCourant, decalerMois } = require("../utils/mois");
const { ETATS, LIBELLE_ETAT, lirePagination, lireTri, echapperRegex } = require("../utils/requete");

function assertId(id) {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError("Identifiant invalide", 400);
  }
}

// filtre de la liste : ?etat=CL&mois=2026-10&recherche=bunisset
async function construireFiltre(query) {
  const filtre = {};
  if (ETATS.includes(query.etat)) filtre.etat = query.etat;
  if (/^\d{4}-(0[1-9]|1[0-2])$/.test(query.mois || "")) filtre.mois = query.mois;

  const recherche = typeof query.recherche === "string" ? query.recherche.trim() : "";
  if (recherche) {
    // la fiche ne contient que l'id du visiteur : on cherche d'abord les visiteurs
    // dont le nom ou le prénom correspond (sans tenir compte des majuscules)
    const motif = new RegExp(echapperRegex(recherche), "i");
    const visiteurs = await Visiteur.find({ $or: [{ nom: motif }, { prenom: motif }] }).select("_id");
    filtre.visiteur = { $in: visiteurs.map((v) => v._id) };
  }
  return filtre;
}

// cherche une fiche et vérifie qu'elle est dans l'état attendu
async function ficheDansEtat(id, etatAttendu, messageSinon) {
  assertId(id);
  const fiche = await Fiche.findById(id);
  if (!fiche) {
    throw new AppError("Fiche introuvable", 404);
  }
  if (fiche.etat !== etatAttendu) {
    throw new AppError(messageSinon, 409);
  }
  return fiche;
}

// fait avancer la fiche d'un état, trace qui l'a fait, enregistre et répond
async function passerA(fiche, etat, req, res) {
  fiche.etat = etat;
  fiche.historiqueEtats.push({ etat, par: req.user.id });
  await fiche.save();
  await fiche.populate("visiteur", "nom prenom");
  res.json(fiche);
}

// GET /comptable/fiches?etat=&mois=&recherche=&tri=&page=&limite=
exports.lister = asyncHandler(async (req, res) => {
  const filtre = await construireFiltre(req.query);
  const { page, limite, aSauter } = lirePagination(req.query, 8);

  const [fiches, total] = await Promise.all([
    Fiche.find(filtre)
      .sort(lireTri(req.query.tri))
      .skip(aSauter)
      .limit(limite)
      .populate("visiteur", "nom prenom ville"),
    Fiche.countDocuments(filtre),
  ]);

  res.json({ fiches, total, page, pages: Math.max(1, Math.ceil(total / limite)) });
});

// GET /comptable/fiches/export.csv : la liste filtrée, pour Excel
exports.exporterCsv = asyncHandler(async (req, res) => {
  const fiches = await Fiche.find(await construireFiltre(req.query))
    .sort({ mois: -1, _id: 1 })
    .populate("visiteur", "nom prenom");

  envoyerCsv(
    res,
    "fiches-de-frais.csv",
    ["Nom", "Prénom", "Mois", "État", "Forfait (€)", "Hors forfait (€)", "Total (€)", "Montant validé (€)"],
    fiches.map((f) => [
      f.visiteur?.nom,
      f.visiteur?.prenom,
      f.mois,
      LIBELLE_ETAT[f.etat],
      f.totaux.forfait,
      f.totaux.horsForfait,
      f.totaux.total,
      f.montantValide,
    ])
  );
});

// PUT /comptable/fiches/:id/lignes/:ligneId : décision sur une dépense hors forfait
// corps : { decision: "VA" | "RE" | "RP", motif } (RP = reporter au mois suivant)
exports.deciderLigne = asyncHandler(async (req, res) => {
  const { decision, motif } = z
    .object({
      decision: z.enum(["VA", "RE", "RP"]),
      motif: z.string().trim().max(200).optional(),
    })
    .refine((d) => d.decision !== "RE" || (d.motif && d.motif.length >= 3), {
      message: "Un refus doit être motivé (3 caractères minimum)",
      path: ["motif"],
    })
    .parse(req.body);

  assertId(req.params.ligneId);
  const fiche = await ficheDansEtat(req.params.id, "CL", "Seule une fiche clôturée peut être contrôlée");
  const ligne = fiche.lignesHorsForfait.id(req.params.ligneId);
  if (!ligne) {
    throw new AppError("Dépense introuvable", 404);
  }

  if (decision === "VA") {
    ligne.etat = "VA";
    ligne.motifRefus = undefined;
  }

  if (decision === "RE") {
    ligne.etat = "RE";
    ligne.motifRefus = motif;
  }

  if (decision === "RP") {
    // la dépense quitte cette fiche pour celle du mois suivant (créée si besoin).
    // On vérifie d'abord que le report est possible : sinon rien ne doit bouger.
    const moisSuivant = decalerMois(fiche.mois, 1);
    let suivante = await Fiche.findOne({ visiteur: fiche.visiteur, mois: moisSuivant });
    if (suivante && suivante.etat !== "CR") {
      throw new AppError(`La fiche de ${moisSuivant} est déjà clôturée : report impossible`, 409);
    }
    if (!suivante) {
      suivante = new Fiche({
        visiteur: fiche.visiteur,
        mois: moisSuivant,
        etat: "CR",
        historiqueEtats: [{ etat: "CR", par: req.user.id }],
      });
    }

    const { date, libelle, montant, justificatif } = ligne;
    suivante.lignesHorsForfait.push({ date, libelle, montant, justificatif, etat: "EA", reporteeDepuis: fiche.mois });
    await suivante.save();
    fiche.lignesHorsForfait.pull({ _id: ligne._id });
  }

  await fiche.save(); // les totaux sont recalculés par le modèle
  await fiche.populate("visiteur", "nom prenom");
  res.json(fiche);
});

// PUT /comptable/fiches/:id/mettre-en-paiement : VA → MP
exports.mettreEnPaiement = asyncHandler(async (req, res) => {
  const fiche = await ficheDansEtat(req.params.id, "VA", "Seule une fiche validée peut être mise en paiement");
  await passerA(fiche, "MP", req, res);
});

// PUT /comptable/fiches/:id/rembourser : MP → RB
exports.rembourser = asyncHandler(async (req, res) => {
  const fiche = await ficheDansEtat(req.params.id, "MP", "Seule une fiche mise en paiement peut être remboursée");
  await passerA(fiche, "RB", req, res);
});

// POST /comptable/cloture-campagne : début de la campagne de validation.
// Les fiches encore en saisie d'un mois PASSÉ sont clôturées d'office ;
// celles du mois en cours ne sont pas touchées.
exports.cloturerCampagne = asyncHandler(async (req, res) => {
  const fiches = await Fiche.find({ etat: "CR", mois: { $lt: moisCourant() } });
  for (const fiche of fiches) {
    fiche.etat = "CL";
    fiche.historiqueEtats.push({ etat: "CL", par: req.user.id });
    await fiche.save();
  }
  res.json({ cloturees: fiches.length });
});
