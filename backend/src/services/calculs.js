const bareme = require("../config/bareme");

// Arrondi au centime : évite les 198.39999999999998 des nombres à virgule
function arrondir(montant) {
  return Math.round(montant * 100) / 100;
}

// Totaux d'une fiche : forfait (quantité × tarif), hors forfait, total, et détail par type.
// Une dépense hors forfait refusée (RE) ne compte pas.
function calculerTotaux(fiche) {
  const parType = { KM: 0, EF: 0, NUI: 0, REP: 0 };
  for (const l of fiche.lignesForfait || []) {
    parType[l.codeType] = arrondir(parType[l.codeType] + l.quantite * bareme.montant(l.codeType));
  }
  const forfait = arrondir(parType.KM + parType.EF + parType.NUI + parType.REP);

  const horsForfait = arrondir(
    (fiche.lignesHorsForfait || [])
      .filter((l) => l.etat !== "RE")
      .reduce((s, l) => s + l.montant, 0)
  );

  return { forfait, horsForfait, total: arrondir(forfait + horsForfait), parType };
}

module.exports = { arrondir, calculerTotaux };
