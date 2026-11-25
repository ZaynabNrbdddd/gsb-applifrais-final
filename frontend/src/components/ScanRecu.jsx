import { useState } from "react";
import { FichesAPI } from "../services/api";

export default function ScanRecu({ ficheId, onAjout }) {
  const [enCours, setEnCours] = useState(false);
  const [proposition, setProposition] = useState(null);
  const [confiance, setConfiance] = useState(null);
  const [erreur, setErreur] = useState(null);
  const [apercu, setApercu] = useState(null); // aperçu local de la photo

  async function analyser(e) {
    const fichier = e.target.files[0];
    if (!fichier) return;

    setErreur(null);
    setApercu(URL.createObjectURL(fichier));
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
      setApercu(null);
      onAjout(); // la fiche se recharge avec le nouveau frais
    } catch (err) {
      setErreur(err.message);
    }
  }

  return (
    <div className="scan">
      <label className={enCours ? "btn-scan desactive" : "btn-scan"}>
        📷 Scanner un reçu
        <input type="file" accept="image/*" onChange={analyser} disabled={enCours} hidden />
      </label>
      {enCours && <p className="note">Lecture du reçu en cours…</p>}
      {erreur && <p className="erreur">{erreur}</p>}

      {proposition && (
        <div className="scan-resultat">
          {apercu && (
            <figure className="apercu">
              <figcaption>La photo du reçu</figcaption>
              <img src={apercu} alt="Reçu envoyé" />
            </figure>
          )}

          <form className="proposition" onSubmit={confirmer}>
            <h3>Proposition (à vérifier)</h3>
            <p className="note">Confiance de lecture : {confiance} %</p>
            <label className={proposition.montant !== "" ? "champ-sur" : "champ-a-verifier"}>
              Montant (€)
              <input
                type="number"
                step="0.01"
                required
                value={proposition.montant}
                onChange={(e) => setProposition({ ...proposition, montant: e.target.value })}
              />
            </label>
            <label className="champ-a-verifier">
              Date
              <input
                type="date"
                required
                value={proposition.date}
                onChange={(e) => setProposition({ ...proposition, date: e.target.value })}
              />
            </label>
            <label className="champ-a-verifier">
              Libellé
              <input
                placeholder="à compléter"
                required
                value={proposition.libelle}
                onChange={(e) => setProposition({ ...proposition, libelle: e.target.value })}
              />
            </label>
            <button>Confirmer le frais</button>
          </form>
        </div>
      )}
    </div>
  );
}
