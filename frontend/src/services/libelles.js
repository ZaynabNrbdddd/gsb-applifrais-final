// Libellés, couleurs et formats partagés par les écrans

export const ETAT = {
  CR: "Créée",
  CL: "Clôturée",
  VA: "Validée",
  MP: "Mise en paiement",
  RB: "Remboursée",
};

// état d'une dépense hors forfait
export const ETAT_LIGNE = {
  EA: "En attente",
  VA: "Validée",
  RE: "Refusée",
};

// les 4 frais forfaitisés + le hors forfait, avec leur couleur dans les graphiques
export const TYPES = [
  { code: "KM", libelle: "Frais kilométrique", couleur: "#6a2c9c" },
  { code: "REP", libelle: "Repas", couleur: "#5eddbe" },
  { code: "NUI", libelle: "Nuitée", couleur: "#8b5cd6" },
  { code: "EF", libelle: "Forfait étape", couleur: "#f0b46e" },
  { code: "HF", libelle: "Hors forfait", couleur: "#b9aecb" },
];

export function euros(montant) {
  return `${(montant ?? 0).toLocaleString("fr-FR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;
}

export function moisCourant() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

// "2026-11" → "novembre 2026" ; court : "nov."
export function libelleMois(mois, court = false) {
  const [annee, numero] = mois.split("-").map(Number);
  const date = new Date(annee, numero - 1, 1);
  return court
    ? date.toLocaleDateString("fr-FR", { month: "short" })
    : date.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
}
