import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { FichesAPI, getVisiteur } from "../services/api";

const ETAT = {
  CR: "Créée",
  CL: "Clôturée",
  VA: "Validée",
  MP: "Mise en paiement",
  RB: "Remboursée",
};

export default function Liste() {
  const [fiches, setFiches] = useState([]);
  const [erreur, setErreur] = useState(null);
  const [succes, setSucces] = useState(null);
  const [mois, setMois] = useState("");
  const role = getVisiteur()?.role;

  function charger() {
    FichesAPI.lister()
      .then(setFiches)
      .catch((e) => setErreur(e.message));
  }

  useEffect(() => {
    charger();
  }, []); // [] = « une seule fois, au montage »

  async function creer(e) {
    e.preventDefault();
    setErreur(null);
    setSucces(null);
    try {
      await FichesAPI.creer(mois);
      setMois("");
      charger(); // recharge la liste
      setSucces(`Fiche ${mois} créée.`);
    } catch (err) {
      setErreur(err.message); // ex. 409 doublon du mois
    }
  }

  async function valider(id) {
    const ok = window.confirm(
      "Valider cette fiche ? Elle sera mise en paiement et ne pourra plus être modifiée."
    );
    if (!ok) return; // l'utilisateur a cliqué sur Annuler

    setErreur(null);
    setSucces(null);
    try {
      await FichesAPI.valider(id); // PUT /fiches/:id/valider (comptable)
      charger(); // recharge la liste
      setSucces("Fiche validée.");
    } catch (err) {
      setErreur(err.message); // ex. 409 si la fiche n'est plus clôturée
    }
  }

  return (
    <div>
      <h1>{role === "comptable" ? "Toutes les fiches" : "Mes fiches"}</h1>

      {erreur && <div className="banniere-erreur">{erreur}</div>}
      {succes && <div className="banniere-succes">{succes}</div>}

      {role === "visiteur" && (
        <form className="ligne-form" onSubmit={creer}>
          <input
            type="month"
            required
            value={mois}
            onChange={(e) => setMois(e.target.value)}
          />
          <button>Nouvelle fiche</button>
        </form>
      )}

      <table>
        <thead>
          <tr>
            <th>Mois</th>
            {role === "comptable" && <th>Visiteur</th>}
            <th>État</th>
            <th>Total</th>
            <th>Action</th>
          </tr>
        </thead>
        <tbody>
          {fiches.map((f) => (
            <tr key={f._id}>
              <td>{f.mois}</td>
              {role === "comptable" && (
                <td>
                  {f.visiteur?.prenom} {f.visiteur?.nom}
                </td>
              )}
              <td className={`etat etat-${f.etat}`}>{ETAT[f.etat]}</td>
              <td>{f.total?.toFixed(2)} €</td>
              <td>
                <Link to={`/fiches/${f._id}`}>Ouvrir</Link>
                {role === "comptable" && f.etat === "CL" && (
                  <button className="btn-valider btn-petit" onClick={() => valider(f._id)}>
                    Valider
                  </button>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}