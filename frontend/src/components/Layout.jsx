import { Outlet, Link } from "react-router-dom";
import { getVisiteur, logout } from "../services/api";

export default function Layout() {
  const v = getVisiteur();

  return (
    <>
      <header className="barre">
        <Link to="/" className="marque">GSB AppliFrais</Link>
        <nav className="barre-droite">
          {v?.role === "comptable" && <Link to="/stats">Statistiques</Link>}
          <span className="utilisateur">
            {v?.prenom} {v?.nom} · {v?.role}
          </span>
          <button className="btn-barre" onClick={logout}>Déconnexion</button>
        </nav>
      </header>

      <main className="contenu">
        <Outlet />
      </main>
    </>
  );
}