const Fiche = require("../models/fiche.model");
const asyncHandler = require("../utils/asyncHandler");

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
