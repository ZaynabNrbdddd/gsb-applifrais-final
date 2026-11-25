import { Outlet, Link } from "react-router-dom";
import { getVisiteur, logout } from "../services/api";

export default function Layout() {
  const v = getVisiteur();

  return (
    <>
      <header className="barre">
        <Link to="/">GSB AppliFrais</Link>
        {v?.role === "comptable" && <Link to="/stats">Statistiques</Link>}
        <span>
          {v?.prenom} {v?.nom} — {v?.role}
        </span>
        <button onClick={logout}>Déconnexion</button>
      </header>

      <main>
        <Outlet />
      </main>
    </>
  );
}