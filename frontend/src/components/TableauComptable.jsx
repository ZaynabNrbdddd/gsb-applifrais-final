import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ComptableAPI, StatsAPI } from "../services/api";
import { ETAT, euros } from "../services/libelles";
import GraphiqueMois from "./GraphiqueMois";

// Tableau de bord du comptable : ce qu'il reste à contrôler et à payer
export default function TableauComptable() {
  const [stats, setStats] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [succes, setSucces] = useState(null);

  function charger() {
    StatsAPI.comptable() // GET /stats/comptable
      .then(setStats)
      .catch((e) => setErreur(e.message));
  }

  useEffect(() => {
    charger();
  }, []);

  async function lancerCampagne() {
    const ok = window.confirm(
      "Lancer la campagne de validation ? Les fiches encore en saisie des mois passés seront clôturées d'office."
    );
    if (!ok) return;

    setErreur(null);
    setSucces(null);
    try {
      const { cloturees } = await ComptableAPI.cloturerCampagne(); // POST /comptable/cloture-campagne
      setSucces(
        cloturees === 0
          ? "Aucune fiche en retard : rien à clôturer."
          : `${cloturees} fiche${cloturees > 1 ? "s" : ""} clôturée${cloturees > 1 ? "s" : ""} d'office.`
      );
      charger();
    } catch (err) {
      setErreur(err.message);
    }
  }

  if (!stats) return erreur ? <div className="banniere-erreur">{erreur}</div> : <p>Chargement…</p>;

  const e = stats.parEtat;
  const maxEtat = Math.max(...Object.values(e).map((x) => x.nb), 1);

  return (
    <div>
      <h1>Tableau de bord</h1>

      {erreur && <div className="banniere-erreur">{erreur}</div>}
      {succes && <div className="banniere-succes">{succes}</div>}

      <div className="indicateurs">
        <div className="indicateur">
          <span>À contrôler</span>
          <b>{euros(e.CL.montant)}</b>
          <Link to="/?etat=CL">
            {e.CL.nb} fiche{e.CL.nb > 1 ? "s" : ""} clôturée{e.CL.nb > 1 ? "s" : ""}
          </Link>
        </div>
        <div className="indicateur">
          <span>À mettre en paiement</span>
          <b>{euros(e.VA.montant)}</b>
          <Link to="/?etat=VA">
            {e.VA.nb} fiche{e.VA.nb > 1 ? "s" : ""} validée{e.VA.nb > 1 ? "s" : ""}
          </Link>
        </div>
        <div className="indicateur">
          <span>En cours de paiement</span>
          <b>{euros(e.MP.montant)}</b>
          <Link to="/?etat=MP">
            {e.MP.nb} fiche{e.MP.nb > 1 ? "s" : ""}
          </Link>
        </div>
      </div>

      <section className="carte">
        <h2>Frais déclarés sur douze mois, tous visiteurs</h2>
        <GraphiqueMois donnees={stats.parMois} />
      </section>

      <div className="colonnes">
        <section>
          <h2>Fiches par état</h2>
          <div className="carte">
            <ul className="repartition">
              {Object.entries(ETAT).map(([code, libelle]) => (
                <li key={code}>
                  <span className={`etat etat-${code}`}>{libelle}</span>
                  <span className="repartition-barre">
                    <span style={{ width: `${(e[code].nb / maxEtat) * 100}%` }} />
                  </span>
                  <span className="nombre">
                    {e[code].nb} · {euros(e[code].montant)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section>
          <h2>Visiteurs qui déclarent le plus en {stats.annee}</h2>
          <div className="carte">
            <ol className="classement">
              {stats.parVisiteur.map((v) => (
                <li key={v.id}>
                  <span>
                    {v.nom} <small className="note">{v.ville}</small>
                  </span>
                  <span className="nombre">
                    {euros(v.total)} <small className="note">({v.nbFiches} fiches)</small>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </section>
      </div>

      <section className="carte campagne">
        <div>
          <h2>Campagne de validation</h2>
          <p className="note">
            Clôture d'office les fiches que les visiteurs ont oublié de clôturer les mois précédents. La fiche du
            mois en cours n'est jamais touchée.
          </p>
        </div>
        <button onClick={lancerCampagne}>Lancer la campagne</button>
      </section>
    </div>
  );
}
