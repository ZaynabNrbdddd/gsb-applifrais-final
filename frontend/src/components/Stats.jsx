import { useEffect, useState } from "react";
import { StatsAPI } from "../services/api";

export default function Stats() {
  const [stats, setStats] = useState([]);
  const [erreur, setErreur] = useState(null);

  useEffect(() => {
    StatsAPI.parType() // GET /stats/par-type
      .then(setStats)
      .catch((e) => setErreur(e.message));
  }, []);

  return (
    <div>
      <h1>Statistiques</h1>
      <p className="note">
        Total des frais forfaitisés par type, sur les fiches validées, mises en
        paiement ou remboursées.
      </p>

      {erreur && <div className="banniere-erreur">{erreur}</div>}

      <table>
        <thead>
          <tr>
            <th>Type de frais</th>
            <th className="nombre">Total</th>
          </tr>
        </thead>
        <tbody>
          {stats.map((s) => (
            <tr key={s._id}>
              <td>{s._id}</td>
              <td className="nombre">{s.total.toFixed(2)} €</td>
            </tr>
          ))}
          {stats.length === 0 && !erreur && (
            <tr>
              <td colSpan={2}>Aucune fiche validée pour l'instant.</td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}
