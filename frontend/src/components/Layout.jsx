import { Outlet, Link, NavLink } from "react-router-dom";
import { getVisiteur, logout } from "../services/api";

export default function Layout() {
  const v = getVisiteur();

  return (
    <>
      <header className="barre">
        <Link to="/" className="marque">GSB AppliFrais</Link>
        <nav className="barre-droite">
          <NavLink to="/tableau-de-bord">Tableau de bord</NavLink>
          {v?.role === "visiteur" && <NavLink to="/ma-fiche">Ma fiche du mois</NavLink>}
          <NavLink to="/" end>
            {v?.role === "comptable" ? "Fiches" : "Mes fiches"}
          </NavLink>
          {v?.role === "comptable" && <NavLink to="/stats">Statistiques</NavLink>}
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