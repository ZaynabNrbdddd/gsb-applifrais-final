import { TYPES, euros } from "../services/libelles";

// Barre de répartition des frais d'une fiche : un segment par type, proportionnel au montant
export default function Bandelette({ totaux }) {
  const parts = TYPES.map((t) => ({
    ...t,
    montant: t.code === "HF" ? totaux.horsForfait : totaux.parType?.[t.code] || 0,
  }));
  const total = parts.reduce((s, p) => s + p.montant, 0);

  return (
    <div className="bandelette">
      <div className="bandelette-barre">
        {total > 0 &&
          parts
            .filter((p) => p.montant > 0)
            .map((p) => (
              <span
                key={p.code}
                title={`${p.libelle} : ${euros(p.montant)}`}
                style={{ width: `${(p.montant / total) * 100}%`, background: p.couleur }}
              />
            ))}
      </div>
      <dl className="bandelette-detail">
        {parts.map((p) => (
          <div key={p.code} className={p.montant > 0 ? "" : "estompe"}>
            <dt>
              <span className="pastille" style={{ background: p.couleur }} />
              {p.libelle}
            </dt>
            <dd>{euros(p.montant)}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
