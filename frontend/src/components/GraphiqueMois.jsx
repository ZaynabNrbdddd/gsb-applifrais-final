import { TYPES, euros, libelleMois } from "../services/libelles";

// Graphique en barres empilées des douze derniers mois, en CSS (sans bibliothèque).
// donnees = [{ mois: "2026-11", KM, REP, NUI, EF, HF, total }, ...]
export default function GraphiqueMois({ donnees }) {
  const max = Math.max(...donnees.map((m) => m.total), 1); // la plus haute barre = 100 %

  return (
    <div className="graphique">
      <div className="graphique-barres">
        {donnees.map((m) => (
          <div key={m.mois} className="graphique-colonne" title={`${libelleMois(m.mois)} : ${euros(m.total)}`}>
            <div className="graphique-pile" style={{ height: `${(m.total / max) * 100}%` }}>
              {TYPES.filter((t) => m[t.code] > 0).map((t) => (
                <span
                  key={t.code}
                  style={{ height: `${(m[t.code] / m.total) * 100}%`, background: t.couleur }}
                />
              ))}
            </div>
            <span className="graphique-mois">{libelleMois(m.mois, true)}</span>
          </div>
        ))}
      </div>
      <Legende />
    </div>
  );
}

export function Legende() {
  return (
    <ul className="legende">
      {TYPES.map((t) => (
        <li key={t.code}>
          <span className="pastille" style={{ background: t.couleur }} />
          {t.libelle}
        </li>
      ))}
    </ul>
  );
}
