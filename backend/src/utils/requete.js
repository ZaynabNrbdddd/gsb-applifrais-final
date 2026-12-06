// Lecture des paramètres de liste (?page, ?limite, ?tri) sans faire confiance au client

const ETATS = ["CR", "CL", "VA", "MP", "RB"];

const LIBELLE_ETAT = {
  CR: "Créée",
  CL: "Clôturée",
  VA: "Validée",
  MP: "Mise en paiement",
  RB: "Remboursée",
};

// ?page=2&limite=10 → { page: 2, limite: 10, aSauter: 10 } (la page 1 commence au début)
function lirePagination(query, limiteParDefaut = 10) {
  const page = Math.max(1, parseInt(query.page, 10) || 1);
  const limite = Math.min(50, Math.max(1, parseInt(query.limite, 10) || limiteParDefaut));
  return { page, limite, aSauter: (page - 1) * limite };
}

// tris autorisés : ?tri=-mois (par défaut), mois, -total, total
const TRIS = {
  "-mois": { mois: -1, _id: 1 },
  mois: { mois: 1, _id: 1 },
  "-total": { "totaux.total": -1, _id: 1 },
  total: { "totaux.total": 1, _id: 1 },
};

function lireTri(tri) {
  return TRIS[tri] || TRIS["-mois"];
}

// neutralise . * ( ) … avant de fabriquer une RegExp avec un texte saisi
function echapperRegex(texte) {
  return texte.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

module.exports = { ETATS, LIBELLE_ETAT, lirePagination, lireTri, echapperRegex };
