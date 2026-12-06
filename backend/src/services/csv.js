// CSV lisible par Excel en français : séparateur « ; », virgule décimale,
// et un BOM au début pour que les accents s'affichent correctement.

function cellule(valeur) {
  if (valeur === null || valeur === undefined) return "";
  if (typeof valeur === "number") return String(valeur).replace(".", ",");
  const texte = String(valeur);
  // une cellule qui contient ; " ou un retour à la ligne est entourée de guillemets
  return /[";\n]/.test(texte) ? `"${texte.replace(/"/g, '""')}"` : texte;
}

function versCsv(entetes, lignes) {
  const contenu = [entetes, ...lignes].map((l) => l.map(cellule).join(";")).join("\r\n");
  return `﻿${contenu}\r\n`;
}

// Envoie le CSV en téléchargement
function envoyerCsv(res, nomFichier, entetes, lignes) {
  res.set("Content-Type", "text/csv; charset=utf-8");
  res.set("Content-Disposition", `attachment; filename="${nomFichier}"`);
  res.send(versCsv(entetes, lignes));
}

module.exports = { versCsv, envoyerCsv };
