import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { FichesAPI, getVisiteur } from "../services/api";
import ScanRecu from "./ScanRecu";

const ETAT = {
  CR: "Créée",
  CL: "Clôturée",
  VA: "Validée",
  MP: "Mise en paiement",
  RB: "Remboursée",
};

// les 4 frais forfaitisés, dans l'ordre de la maquette
const FORFAITS = [
  { code: "KM", libelle: "Frais kilométrique", unite: "km" },
  { code: "REP", libelle: "Repas", unite: "repas" },
  { code: "NUI", libelle: "Nuitée", unite: "nuits" },
  { code: "EF", libelle: "Forfait étape", unite: "jours" },
];

export default function Detail() {
  const { id } = useParams(); // l'id vient de l'URL /fiches/:id
  const [fiche, setFiche] = useState(null);
  const role = getVisiteur()?.role;
  const [ligne, setLigne] = useState({ date: "", libelle: "", montant: "" });
  const [quantites, setQuantites] = useState({}); // { KM: 100, REP: 0, ... }

  function charger() {
    FichesAPI.lire(id)
      .then((f) => {
        setFiche(f);
        // pré-remplit les champs avec les quantités déjà enregistrées
        const q = {};
        FORFAITS.forEach(({ code }) => {
          q[code] = f.lignesForfait.find((l) => l.codeType === code)?.quantite ?? 0;
        });
        setQuantites(q);
      })
      .catch(() => {});
  }

  useEffect(() => {
    charger();
  }, [id]); // recharge si l'id change

  async function action(promesse) {
    // factorise clôturer et valider
    try {
      await promesse();
      charger(); // relit la fiche complète, nom du visiteur compris
    } catch (err) {
      alert(err.message); // ex. 409 si mauvais état
    }
  }

  async function ajouter(e) {
    e.preventDefault();
    await FichesAPI.ajouterLigne(id, ligne); // POST /fiches/:id/lignes
    charger(); // relit la fiche complète, total et nom du visiteur compris
    setLigne({ date: "", libelle: "", montant: "" }); // on vide le formulaire
  }

  function enregistrerForfait(e) {
    e.preventDefault();
    const lignes = FORFAITS.map(({ code }) => ({
      codeType: code,
      quantite: Number(quantites[code]) || 0,
    }));
    action(() => FichesAPI.forfait(id, lignes)); // PUT /fiches/:id/forfait, puis charger()
  }

  function voirRecu(cle) {
    FichesAPI.justificatif(id, cle)
      .then((r) => window.open(r.url))
      .catch((err) => alert(err.message));
  }

  if (!fiche) return <p>Chargement…</p>; // tant que l'API n'a pas répondu

  return (
    <div>
      <h1>
        Fiche {fiche.mois} — {fiche.visiteur?.prenom} {fiche.visiteur?.nom}
      </h1>
      <p>
        État : <b>{ETAT[fiche.etat]}</b> · Total : <b>{fiche.total?.toFixed(2)} €</b>
      </p>

      <h2>Frais forfaitisés</h2>
      {fiche.etat === "CR" && role === "visiteur" ? (
        <form onSubmit={enregistrerForfait}>
          {FORFAITS.map(({ code, libelle, unite }) => (
            <label key={code}>
              {libelle}
              <input
                type="number"
                min="0"
                value={quantites[code] ?? 0}
                onChange={(e) => setQuantites({ ...quantites, [code]: e.target.value })}
              />
              {unite}
            </label>
          ))}
          <button>Enregistrer</button>
        </form>
      ) : (
        <ul>
          {fiche.lignesForfait.map((l, i) => (
            <li key={i}>
              {l.codeType} × {l.quantite}
            </li>
          ))}
        </ul>
      )}

      <h2>Frais hors forfait</h2>
      <ul>
        {fiche.lignesHorsForfait.map((l) => (
          <li key={l._id}>
            {new Date(l.date).toLocaleDateString()} — {l.libelle} — {l.montant} €{" "}
            {l.justificatif && (
              <button onClick={() => voirRecu(l.justificatif)}>Voir le reçu</button>
            )}
          </li>
        ))}
      </ul>

      {fiche.etat === "CR" && role === "visiteur" && (
        <form onSubmit={ajouter}>
          <input
            type="date"
            value={ligne.date}
            onChange={(e) => setLigne({ ...ligne, date: e.target.value })}
          />
          <input
            placeholder="Libellé"
            value={ligne.libelle}
            onChange={(e) => setLigne({ ...ligne, libelle: e.target.value })}
          />
          <input
            type="number"
            placeholder="Montant"
            value={ligne.montant}
            onChange={(e) => setLigne({ ...ligne, montant: e.target.value })}
          />
          <button>+ Ajouter</button>
        </form>
      )}

      {fiche.etat === "CR" && role === "visiteur" && (
        <ScanRecu ficheId={fiche._id} onAjout={charger} />
      )}

      {fiche.etat === "CR" && role === "visiteur" && (
        <button onClick={() => action(() => FichesAPI.cloturer(fiche._id))}>
          Clôturer
        </button>
      )}

      {fiche.etat === "CL" && role === "comptable" && (
        <button onClick={() => action(() => FichesAPI.valider(fiche._id))}>
          Valider
        </button>
      )}
    </div>
  );
}