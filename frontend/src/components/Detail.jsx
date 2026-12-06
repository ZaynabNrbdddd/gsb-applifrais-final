import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { ComptableAPI, FichesAPI, getVisiteur } from "../services/api";
import { ETAT, ETAT_LIGNE, euros, libelleMois } from "../services/libelles";
import Bandelette from "./Bandelette";
import ScanRecu from "./ScanRecu";

// les 4 frais forfaitisés, dans l'ordre de la maquette
const FORFAITS = [
  { code: "KM", libelle: "Frais kilométrique", unite: "km" },
  { code: "REP", libelle: "Repas", unite: "repas" },
  { code: "NUI", libelle: "Nuitée", unite: "nuits" },
  { code: "EF", libelle: "Forfait étape", unite: "jours" },
];

// quantités enregistrées sur la fiche : { KM: 100, REP: 2, NUI: 0, EF: 0 }
function quantitesDe(fiche) {
  const q = {};
  FORFAITS.forEach(({ code }) => {
    q[code] = fiche.lignesForfait.find((l) => l.codeType === code)?.quantite ?? 0;
  });
  return q;
}

// "2026-11" → "10 décembre 2026" : date limite de saisie rappelée au visiteur
function dateLimite(mois) {
  const [annee, numero] = mois.split("-").map(Number);
  return new Date(annee, numero, 10).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}

export default function Detail() {
  const { id } = useParams(); // l'id vient de l'URL /fiches/:id
  const [fiche, setFiche] = useState(null);
  const role = getVisiteur()?.role;
  const [ligne, setLigne] = useState({ date: "", libelle: "", montant: "" });
  const [quantites, setQuantites] = useState({}); // { KM: 100, REP: 0, ... }
  const [refus, setRefus] = useState({ ligneId: null, motif: "" }); // dépense en cours de refus

  function charger() {
    FichesAPI.lire(id)
      .then((f) => {
        setFiche(f);
        setQuantites(quantitesDe(f)); // pré-remplit les champs avec les quantités enregistrées
      })
      .catch(() => {});
  }

  useEffect(() => {
    charger();
  }, [id]); // recharge si l'id change

  async function action(promesse, confirmation) {
    // factorise les actions qui modifient la fiche : on recharge ensuite la fiche complète
    if (confirmation && !window.confirm(confirmation)) return; // Annuler : on ne fait rien

    try {
      await promesse();
      charger(); // relit la fiche complète, nom du visiteur compris
    } catch (err) {
      alert(err.message); // ex. 409 si mauvais état
    }
  }

  async function ajouter(e) {
    e.preventDefault();
    try {
      await FichesAPI.ajouterLigne(id, ligne); // POST /fiches/:id/lignes
      charger(); // relit la fiche complète, total et nom du visiteur compris
      setLigne({ date: "", libelle: "", montant: "" }); // on vide le formulaire
    } catch (err) {
      alert(err.message); // ex. date dans le futur, libellé trop court
    }
  }

  function enregistrerForfait(e) {
    e.preventDefault();
    const lignes = FORFAITS.map(({ code }) => ({
      codeType: code,
      quantite: Number(quantites[code]) || 0,
    }));
    action(() => FichesAPI.forfait(id, lignes)); // PUT /fiches/:id/forfait, sans confirmation
  }

  function voirRecu(cle) {
    FichesAPI.justificatif(id, cle)
      .then((r) => window.open(r.url))
      .catch((err) => alert(err.message));
  }

  // décision du comptable sur une dépense : VA (valider), RE (refuser), RP (reporter)
  function decider(l, decision, motif) {
    const confirmation =
      decision === "RP" ? `Reporter « ${l.libelle} » sur la fiche du mois suivant ?` : null;
    action(() => ComptableAPI.decider(id, l._id, decision, motif), confirmation);
    setRefus({ ligneId: null, motif: "" });
  }

  if (!fiche) return <p>Chargement…</p>; // tant que l'API n'a pas répondu

  const enSaisie = fiche.etat === "CR" && role === "visiteur"; // le visiteur peut modifier
  const aControler = fiche.etat === "CL" && role === "comptable"; // le comptable peut décider
  const forfaitModifie = FORFAITS.some(({ code }) => Number(quantites[code] || 0) !== quantitesDe(fiche)[code]);

  return (
    <div>
      <h1>
        Fiche {fiche.mois} de {fiche.visiteur?.prenom} {fiche.visiteur?.nom}
      </h1>
      <p className="sous-titre">
        État : <b className={`etat etat-${fiche.etat}`}>{ETAT[fiche.etat]}</b> · Total :{" "}
        <b>{euros(fiche.total)}</b>
        {fiche.montantValide > 0 && (
          <>
            {" "}
            · Montant validé : <b>{euros(fiche.montantValide)}</b>
          </>
        )}
      </p>

      {enSaisie && (
        <div className="banniere-alerte">
          Pensez à saisir tous vos frais de {libelleMois(fiche.mois)} et à clôturer la fiche avant le{" "}
          <b>{dateLimite(fiche.mois)}</b> : passé cette date, le comptable la clôture d'office.
        </div>
      )}

      <section className="carte">
        <h2>Récapitulatif</h2>
        <Bandelette totaux={fiche.totaux} />
        <dl className="recap">
          <div>
            <dt>Frais forfaitisés</dt>
            <dd>{euros(fiche.totaux.forfait)}</dd>
          </div>
          <div>
            <dt>Frais hors forfait{fiche.lignesHorsForfait.some((l) => l.etat === "RE") && " (hors refusés)"}</dt>
            <dd>{euros(fiche.totaux.horsForfait)}</dd>
          </div>
          <div className="recap-total">
            <dt>Total du mois</dt>
            <dd>{euros(fiche.total)}</dd>
          </div>
        </dl>
      </section>

      <div className="colonnes">
        <section>
          <h2>Frais forfaitisés</h2>
          <div className="carte">
            {enSaisie ? (
              <form className="forfait" onSubmit={enregistrerForfait}>
                {FORFAITS.map(({ code, libelle, unite }) => (
                  <label key={code} className="ligne-forfait">
                    <span>{libelle}</span>
                    <input
                      type="number"
                      min="0"
                      value={quantites[code] ?? 0}
                      onChange={(e) => setQuantites({ ...quantites, [code]: e.target.value })}
                    />
                    <span className="unite">{unite}</span>
                  </label>
                ))}
                <div className="forfait-pied">
                  {forfaitModifie && <span className="note">Modifications non enregistrées</span>}
                  <button className="btn-secondaire" disabled={!forfaitModifie}>
                    Enregistrer
                  </button>
                </div>
              </form>
            ) : (
              <ul className="lignes">
                {fiche.lignesForfait.map((l, i) => (
                  <li key={i}>
                    <span>
                      {FORFAITS.find((x) => x.code === l.codeType)?.libelle ?? l.codeType} × {l.quantite}
                    </span>
                    <span>{euros(fiche.totaux.parType?.[l.codeType])}</span>
                  </li>
                ))}
                {fiche.lignesForfait.length === 0 && <li className="note">Aucun frais forfaitisé.</li>}
              </ul>
            )}
          </div>
        </section>

        <section>
          <h2>Frais hors forfait</h2>
          <div className="carte">
            <ul className="lignes">
              {fiche.lignesHorsForfait.map((l) => (
                <li key={l._id} className="ligne-hf">
                  <div className="ligne-hf-haut">
                    <span className={l.etat === "RE" ? "barree" : ""}>
                      {new Date(l.date).toLocaleDateString()} · {l.libelle} · {euros(l.montant)}
                    </span>
                    <span className={`badge badge-${l.etat}`}>{ETAT_LIGNE[l.etat]}</span>
                  </div>
                  {l.motifRefus && <small className="erreur">Motif du refus : {l.motifRefus}</small>}
                  {l.reporteeDepuis && (
                    <small className="note">Reportée depuis {libelleMois(l.reporteeDepuis)}</small>
                  )}

                  <div className="ligne-hf-actions">
                    {l.justificatif && (
                      <button className="btn-lien" onClick={() => voirRecu(l.justificatif)}>
                        Voir le reçu
                      </button>
                    )}
                    {enSaisie && (
                      <button
                        className="btn-lien btn-lien-danger"
                        onClick={() =>
                          action(
                            () => FichesAPI.supprimerLigne(id, l._id),
                            `Supprimer la dépense « ${l.libelle} » (${euros(l.montant)}) ?`
                          )
                        }
                      >
                        Supprimer
                      </button>
                    )}
                    {aControler && refus.ligneId !== l._id && (
                      <>
                        <button className="btn-lien" disabled={l.etat === "VA"} onClick={() => decider(l, "VA")}>
                          Valider
                        </button>
                        <button
                          className="btn-lien btn-lien-danger"
                          disabled={l.etat === "RE"}
                          onClick={() => setRefus({ ligneId: l._id, motif: "" })}
                        >
                          Refuser
                        </button>
                        <button className="btn-lien" onClick={() => decider(l, "RP")}>
                          Reporter au mois suivant
                        </button>
                      </>
                    )}
                  </div>

                  {aControler && refus.ligneId === l._id && (
                    <form
                      className="ligne-form"
                      onSubmit={(e) => {
                        e.preventDefault();
                        decider(l, "RE", refus.motif);
                      }}
                    >
                      <input
                        placeholder="Motif du refus (ex. justificatif illisible)"
                        value={refus.motif}
                        maxLength={200}
                        autoFocus
                        onChange={(e) => setRefus({ ...refus, motif: e.target.value })}
                      />
                      <button className="btn-petit btn-danger" disabled={refus.motif.trim().length < 3}>
                        Refuser
                      </button>
                      <button
                        type="button"
                        className="btn-petit btn-secondaire"
                        onClick={() => setRefus({ ligneId: null, motif: "" })}
                      >
                        Annuler
                      </button>
                    </form>
                  )}
                </li>
              ))}
              {fiche.lignesHorsForfait.length === 0 && <li className="note">Aucun frais.</li>}
            </ul>

            {enSaisie && (
              <form className="ligne-form" onSubmit={ajouter}>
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
                <button className="btn-petit">+ Ajouter</button>
              </form>
            )}

            {enSaisie && <ScanRecu ficheId={fiche._id} onAjout={charger} />}
          </div>
        </section>
      </div>

      {enSaisie && (
        <button
          className="btn-grand"
          disabled={forfaitModifie}
          title={forfaitModifie ? "Enregistrez d'abord vos frais forfaitisés" : undefined}
          onClick={() =>
            action(
              () => FichesAPI.cloturer(fiche._id),
              `Clôturer la fiche ${fiche.mois} ? Vous ne pourrez plus ajouter ni modifier de frais.`
            )
          }
        >
          Clôturer la fiche
        </button>
      )}

      {aControler && (
        <button
          className="btn-valider btn-grand"
          onClick={() =>
            action(
              () => FichesAPI.valider(fiche._id),
              `Valider la fiche ${fiche.mois} de ${fiche.visiteur?.prenom} ${fiche.visiteur?.nom} ? Les dépenses encore en attente seront acceptées.`
            )
          }
        >
          Valider la fiche
        </button>
      )}

      {fiche.etat === "VA" && role === "comptable" && (
        <button
          className="btn-valider btn-grand"
          onClick={() =>
            action(
              () => ComptableAPI.mettreEnPaiement(fiche._id),
              `Mettre en paiement ${euros(fiche.montantValide)} pour ${fiche.visiteur?.prenom} ${fiche.visiteur?.nom} ?`
            )
          }
        >
          Mettre en paiement
        </button>
      )}

      {fiche.etat === "MP" && role === "comptable" && (
        <button
          className="btn-valider btn-grand"
          onClick={() =>
            action(() => ComptableAPI.rembourser(fiche._id), "Confirmer que cette fiche a été remboursée ?")
          }
        >
          Marquer remboursée
        </button>
      )}

      <section>
        <h2>Suivi de la fiche</h2>
        <ol className="suivi">
          {fiche.historiqueEtats.map((e, i) => (
            <li key={i}>
              <b className={`etat etat-${e.etat}`}>{ETAT[e.etat]}</b>
              <span className="note">
                le {new Date(e.date).toLocaleDateString("fr-FR")} à{" "}
                {new Date(e.date).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}
                {e.par && ` par ${e.par.prenom} ${e.par.nom}`}
              </span>
            </li>
          ))}
        </ol>
      </section>
    </div>
  );
}
