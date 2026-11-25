// Copie en mémoire du barème, avec les mêmes valeurs que la collection typesFrais
const TARIFS = { KM: 0.62, EF: 110, NUI: 80, REP: 25 };

function montant(code) {
  return TARIFS[code] ?? 0;
}

module.exports = { montant, TARIFS };