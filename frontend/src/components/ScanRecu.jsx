import { useState } from "react";
import { FichesAPI } from "../services/api";

export default function ScanRecu({ ficheId, onAjout }) {
  const [enCours, setEnCours] = useState(false);
  const [proposition, setProposition] = useState(null);
  const [confiance, setConfiance] = useState(null);
  const [erreur, setErreur] = useState(null);

  async function analyser(e) {
    const fichier = e.target.files[0];
    if (!fichier) return;

    setErreur(null);
    setEnCours(true);
    try {
      const res = await FichesAPI.analyser(ficheId, fichier);
      setProposition({
        date: "",
        libelle: "",
        montant: res.proposition.montant ?? "",
        justificatif: res.proposition.justificatif,
      });
      setConfiance(res.confiance);
    } catch (err) {
      setErreur(err.message);
    } finally {
      setEnCours(false);
    }
  }

  async function confirmer(e) {
    e.preventDefault();
    try {
      await FichesAPI.ajouterLigne(ficheId, proposition);
      setProposition(null);
      onAjout(); // la fiche se recharge avec le nouveau frais
    } catch (err) {
      setErreur(err.message);
    }
  }

  return (
    <div>
      <h3>Scanner un reçu</h3>
      <input type="file" accept="image/*" onChange={analyser} disabled={enCours} />
      {enCours && <p>Lecture du reçu en cours…</p>}
      {erreur && <p className="erreur">{erreur}</p>}

      {proposition && (
        <form onSubmit={confirmer}>
          <p>Proposition à vérifier (confiance de lecture : {confiance} %)</p>
          <input
            type="date"
            required
            value={proposition.date}
            onChange={(e) => setProposition({ ...proposition, date: e.target.value })}
          />
          <input
            placeholder="Libellé"
            required
            value={proposition.libelle}
            onChange={(e) => setProposition({ ...proposition, libelle: e.target.value })}
          />
          <input
            type="number"
            step="0.01"
            required
            value={proposition.montant}
            onChange={(e) => setProposition({ ...proposition, montant: e.target.value })}
          />
          <button>Confirmer le frais</button>
        </form>
      )}
    </div>
  );
}