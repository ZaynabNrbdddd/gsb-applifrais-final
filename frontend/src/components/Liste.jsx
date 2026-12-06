import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { ComptableAPI, FichesAPI, getVisiteur } from "../services/api";
import { ETAT, euros } from "../services/libelles";
import Pagination from "./Pagination";

// l'action qui fait avancer une fiche côté comptable, selon son état
const ACTION_SUIVANTE = {
  CL: { libelle: "Valider", appel: FichesAPI.valider, fait: "Fiche validée." },
  VA: { libelle: "Mettre en paiement", appel: ComptableAPI.mettreEnPaiement, fait: "Fiche mise en paiement." },
  MP: { libelle: "Rembourser", appel: ComptableAPI.rembourser, fait: "Fiche marquée remboursée." },
};

export default function Liste() {
  const [resultat, setResultat] = useState({ fiches: [], total: 0, page: 1, pages: 1, annees: [] });
  const [erreur, setErreur] = useState(null);
  const [succes, setSucces] = useState(null);
  const [mois, setMois] = useState("");
  const role = getVisiteur()?.role;

  // les filtres vivent dans l'adresse (?etat=CL&page=2) : un lien ou F5 les conserve
  const [params, setParams] = useSearchParams();
  const filtres = Object.fromEntries(params);
  const [recherche, setRecherche] = useState(filtres.recherche || "");

  function charger() {
    const appel = role === "comptable" ? ComptableAPI.lister : FichesAPI.historique;
    appel(filtres)
      .then(setResultat)
      .catch((e) => setErreur(e.message));
  }

  useEffect(() => {
    charger();
  }, [params.toString()]); // recharge quand un filtre ou la page change

  // changer un filtre ramène toujours à la page 1
  function filtrer(nom, valeur) {
    const suivants = { ...filtres, [nom]: valeur, page: "" };
    setParams(Object.fromEntries(Object.entries(suivants).filter(([, v]) => v)));
  }

  // la recherche part 300 ms après la dernière frappe (pas une requête par lettre)
  useEffect(() => {
    if (recherche === (filtres.recherche || "")) return;
    const minuteur = setTimeout(() => filtrer("recherche", recherche.trim()), 300);
    return () => clearTimeout(minuteur);
  }, [recherche]);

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

  async function avancer(fiche) {
    const action = ACTION_SUIVANTE[fiche.etat];
    const ok = window.confirm(
      `${action.libelle} la fiche ${fiche.mois} de ${fiche.visiteur?.prenom} ${fiche.visiteur?.nom} ?`
    );
    if (!ok) return; // l'utilisateur a cliqué sur Annuler

    setErreur(null);
    setSucces(null);
    try {
      await action.appel(fiche._id);
      charger(); // recharge la liste
      setSucces(action.fait);
    } catch (err) {
      setErreur(err.message); // ex. 409 si la fiche a changé d'état entre-temps
    }
  }

  async function exporter() {
    try {
      await (role === "comptable" ? ComptableAPI.exporter(filtres) : FichesAPI.exporter(filtres));
    } catch (err) {
      setErreur(err.message);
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

      <div className="filtres">
        {role === "comptable" && (
          <input
            type="search"
            placeholder="Rechercher un visiteur"
            value={recherche}
            onChange={(e) => setRecherche(e.target.value)}
          />
        )}
        <select value={filtres.etat || ""} onChange={(e) => filtrer("etat", e.target.value)}>
          <option value="">Tous les états</option>
          {Object.entries(ETAT).map(([code, libelle]) => (
            <option key={code} value={code}>
              {libelle}
            </option>
          ))}
        </select>
        {role === "comptable" ? (
          <input type="month" value={filtres.mois || ""} onChange={(e) => filtrer("mois", e.target.value)} />
        ) : (
          <select value={filtres.annee || ""} onChange={(e) => filtrer("annee", e.target.value)}>
            <option value="">Toutes les années</option>
            {resultat.annees?.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        )}
        <select value={filtres.tri || ""} onChange={(e) => filtrer("tri", e.target.value)}>
          <option value="">Plus récentes d'abord</option>
          <option value="mois">Plus anciennes d'abord</option>
          <option value="-total">Montant décroissant</option>
          <option value="total">Montant croissant</option>
        </select>
        <button className="btn-secondaire" onClick={exporter}>
          Exporter en CSV
        </button>
      </div>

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
          {resultat.fiches.map((f) => (
            <tr key={f._id}>
              <td>{f.mois}</td>
              {role === "comptable" && (
                <td>
                  {f.visiteur?.prenom} {f.visiteur?.nom}
                </td>
              )}
              <td className={`etat etat-${f.etat}`}>{ETAT[f.etat]}</td>
              <td>{euros(f.total)}</td>
              <td>
                <Link to={`/fiches/${f._id}`}>Ouvrir</Link>
                {role === "comptable" && ACTION_SUIVANTE[f.etat] && (
                  <button className="btn-valider btn-petit" onClick={() => avancer(f)}>
                    {ACTION_SUIVANTE[f.etat].libelle}
                  </button>
                )}
              </td>
            </tr>
          ))}
          {resultat.fiches.length === 0 && (
            <tr>
              <td colSpan={5} className="note">
                Aucune fiche ne correspond à ces filtres.
              </td>
            </tr>
          )}
        </tbody>
      </table>

      <Pagination
        page={resultat.page}
        pages={resultat.pages}
        total={resultat.total}
        onPage={(p) => setParams({ ...filtres, page: String(p) })}
      />
    </div>
  );
}
