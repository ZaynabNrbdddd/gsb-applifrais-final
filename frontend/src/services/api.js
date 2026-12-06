const API_URL = import.meta.env.VITE_API_URL; // ex. http://localhost:3000/api/v1

// --- session : jeton + profil, rangés dans le navigateur ---
export function getToken() {
  return localStorage.getItem("token");
}

export function getVisiteur() {
  try {
    return JSON.parse(localStorage.getItem("visiteur"));
  } catch {
    return null;
  }
}

export function setSession(token, visiteur) {
  localStorage.setItem("token", token);
  localStorage.setItem("visiteur", JSON.stringify(visiteur));
}

export function logout() {
  localStorage.clear();
  location.href = "/login";
}

// --- appel générique : colle le jeton, centralise les erreurs ---
async function http(path, options = {}) {
  const token = getToken();

  const res = await fetch(`${API_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...options,
  });

  if (res.status === 401 && token) {
    logout();
    throw new Error("Session expirée");
  }

  if (!res.ok) {
    const b = await res.json().catch(() => ({}));
    // erreur Zod : on affiche le premier message précis (ex. « Le libellé doit faire… »)
    throw new Error(b.champs?.[0]?.message || b.error || `Erreur ${res.status}`);
  }

  return res.json();
}

// --- téléchargement d'un fichier (export CSV) : le jeton doit accompagner la requête ---
async function telecharger(path, nomFichier) {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { Authorization: `Bearer ${getToken()}` },
  });
  if (!res.ok) {
    throw new Error(`Erreur ${res.status} lors de l'export`);
  }

  const lien = document.createElement("a");
  lien.href = URL.createObjectURL(await res.blob());
  lien.download = nomFichier;
  lien.click();
  URL.revokeObjectURL(lien.href);
}

// { etat: "CL", page: 2, recherche: "" } → "?etat=CL&page=2" (les valeurs vides sont ignorées)
function versQuery(params = {}) {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== "" && v != null));
  return q.toString() ? `?${q}` : "";
}

// --- envoi d'un fichier (photo de reçu) ---
async function envoyerFichier(path, fichier) {
  const form = new FormData();
  form.append("photo", fichier);

  const res = await fetch(`${API_URL}${path}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${getToken()}` },
    body: form,
  });

  if (!res.ok) {
    const b = await res.json().catch(() => ({}));
    throw new Error(b.error || `Erreur ${res.status} lors de l'envoi`);
  }

  return res.json();
}

// --- actions métier (chaque fonction = une route de l'API) ---
export const AuthAPI = {
  login: (email, password) =>
    http("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    }),
};

export const FichesAPI = {
  lister: () => http("/fiches"),
  lire: (id) => http(`/fiches/${id}`),
  creer: (mois) =>
    http("/fiches", { method: "POST", body: JSON.stringify({ mois }) }),
  ajouterLigne: (id, ligne) =>
    http(`/fiches/${id}/lignes`, { method: "POST", body: JSON.stringify(ligne) }),
  forfait: (id, lignes) =>
    http(`/fiches/${id}/forfait`, { method: "PUT", body: JSON.stringify(lignes) }),
  cloturer: (id) =>http(`/fiches/${id}/cloturer`, { method: "PUT" }),
  valider: (id) => http(`/fiches/${id}/valider`, { method: "PUT" }),
  analyser: (id, fichier) => envoyerFichier(`/fiches/${id}/analyse`, fichier),
  justificatif: (id, cle) =>
    http(`/fiches/${id}/justificatif?cle=${encodeURIComponent(cle)}`),
  courante: () => http("/fiches/courante"),
  historique: (params) => http(`/fiches/historique${versQuery(params)}`),
  exporter: (params) => telecharger(`/fiches/export.csv${versQuery(params)}`, "mes-fiches.csv"),
  supprimerLigne: (id, ligneId) => http(`/fiches/${id}/lignes/${ligneId}`, { method: "DELETE" }),
};

export const ComptableAPI = {
  lister: (params) => http(`/comptable/fiches${versQuery(params)}`),
  exporter: (params) =>
    telecharger(`/comptable/fiches/export.csv${versQuery(params)}`, "fiches-de-frais.csv"),
  decider: (id, ligneId, decision, motif) =>
    http(`/comptable/fiches/${id}/lignes/${ligneId}`, {
      method: "PUT",
      body: JSON.stringify({ decision, motif }),
    }),
  mettreEnPaiement: (id) => http(`/comptable/fiches/${id}/mettre-en-paiement`, { method: "PUT" }),
  rembourser: (id) => http(`/comptable/fiches/${id}/rembourser`, { method: "PUT" }),
  cloturerCampagne: () => http("/comptable/cloture-campagne", { method: "POST" }),
};

export const StatsAPI = {
  parType: () => http("/stats/par-type"),
  visiteur: () => http("/stats/visiteur"),
  comptable: () => http("/stats/comptable"),
};