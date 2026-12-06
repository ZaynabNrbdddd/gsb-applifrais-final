// Outils pour les mois au format "AAAA-MM"

function formaterMois(date) {
  const mois = String(date.getMonth() + 1).padStart(2, "0"); // getMonth() : 0 = janvier
  return `${date.getFullYear()}-${mois}`;
}

function moisCourant() {
  return formaterMois(new Date());
}

// decalerMois("2026-11", 1) → "2026-12" ; decalerMois("2026-01", -1) → "2025-12"
function decalerMois(mois, decalage) {
  const [annee, numero] = mois.split("-").map(Number);
  return formaterMois(new Date(annee, numero - 1 + decalage, 1));
}

// Les douze derniers mois, du plus ancien au mois courant inclus
function douzeDerniersMois() {
  const courant = moisCourant();
  return Array.from({ length: 12 }, (_, i) => decalerMois(courant, i - 11));
}

module.exports = { formaterMois, moisCourant, decalerMois, douzeDerniersMois };
