import { NavLink, Outlet } from "react-router-dom";

export default function DriverLayout({ utilisateur, onLogout }) {
    return (
        <main>
            <header>
                <h1>Espace Chauffeur</h1>

                <button type="button" onClick={onLogout}>
                    Se déconnecter
                </button>
            </header>

            <p>Bienvenue, {utilisateur.nom}.</p>

            <nav aria-label="Menu chauffeur">
                <NavLink to="/chauffeur" end>
                    Accueil
                </NavLink>

                {" | "}

                <NavLink to="/chauffeur/trajets">
                    Mes trajets
                </NavLink>
            </nav>

            <Outlet />
        </main>
    );
}