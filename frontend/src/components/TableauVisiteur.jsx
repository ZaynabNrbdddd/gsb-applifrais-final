import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { StatsAPI } from "../services/api";
import { euros } from "../services/libelles";
import GraphiqueMois from "./GraphiqueMois";

// Tableau de bord du visiteur : où en sont mes frais ?
export default function TableauVisiteur() {
  const [stats, setStats] = useState(null);
  const [erreur, setErreur] = useState(null);

  useEffect(() => {
    StatsAPI.visiteur() // GET /stats/visiteur
      .then(setStats)
      .catch((e) => setErreur(e.message));
  }, []);

  if (erreur) return <div className="banniere-erreur">{erreur}</div>;
  if (!stats) return <p>Chargement…</p>;

  const i = stats.indicateurs;

  return (
    <div>
      <h1>Tableau de bord</h1>

      <div className="indicateurs">
        <div className="indicateur">
          <span>En cours de saisie</span>
          <b>{euros(i.enSaisie)}</b>
          <Link to="/ma-fiche">Ma fiche du mois</Link>
        </div>
        <div className="indicateur">
          <span>En attente de remboursement</span>
          <b>{euros(i.enAttente)}</b>
          <small className="note">
            {i.nbEnAttente} fiche{i.nbEnAttente > 1 ? "s" : ""} clôturée{i.nbEnAttente > 1 ? "s" : ""}, validée
            {i.nbEnAttente > 1 ? "s" : ""} ou en paiement
          </small>
        </div>
        <div className="indicateur">
          <span>Remboursé en {i.annee}</span>
          <b>{euros(i.rembourseAnnee)}</b>
          <Link to="/">Mes fiches</Link>
        </div>
      </div>

      <section className="carte">
        <h2>Mes frais sur douze mois</h2>
        <GraphiqueMois donnees={stats.parMois} />
      </section>
    </div>
  );
}
