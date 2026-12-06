import { useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import { FichesAPI } from "../services/api";
import { libelleMois, moisCourant } from "../services/libelles";

// « Ma fiche du mois » : ouvre la fiche en cours de saisie, ou propose de la créer
export default function MaFiche() {
  const [ficheId, setFicheId] = useState(null);
  const [absente, setAbsente] = useState(false);
  const [erreur, setErreur] = useState(null);

  useEffect(() => {
    FichesAPI.courante() // GET /fiches/courante
      .then((f) => setFicheId(f._id))
      .catch(() => setAbsente(true)); // 404 : aucune fiche en cours
  }, []);

  async function creer() {
    setErreur(null);
    try {
      const f = await FichesAPI.creer(moisCourant()); // POST /fiches avec le mois courant
      setFicheId(f._id);
    } catch (err) {
      setErreur(err.message); // ex. 409 : la fiche du mois existe déjà (clôturée)
    }
  }

  if (ficheId) return <Navigate to={`/fiches/${ficheId}`} replace />;
  if (!absente) return <p>Chargement…</p>;

  return (
    <div>
      <h1>Ma fiche du mois</h1>
      {erreur && <div className="banniere-erreur">{erreur}</div>}
      <div className="carte vide">
        <p>Vous n'avez pas de fiche en cours de saisie.</p>
        <button onClick={creer}>Créer la fiche de {libelleMois(moisCourant())}</button>
      </div>
    </div>
  );
}
