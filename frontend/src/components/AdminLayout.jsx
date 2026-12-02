import { NavLink, Outlet } from "react-router-dom";

export default function AdminLayout({ utilisateur, onLogout }) {
    return (
        <main>
            <header>
                <h1>Espace Admin</h1>

                <button type="button" onClick={onLogout}>
                    Se déconnecter
                </button>
            </header>

            <p>Bienvenue, {utilisateur.nom}.</p>

            <nav aria-label="Menu administrateur">
                <NavLink to="/admin" end>
                    Accueil
                </NavLink>

                {" | "}

                <NavLink to="/admin/camions">
                    Camions
                </NavLink>

                {" | "}

                <NavLink to="/admin/utilisateurs">
                    Utilisateurs
                </NavLink>

                {" | "}

                <NavLink to="/admin/remorques">
                    Remorques
                </NavLink>
            </nav>

            <Outlet />
        </main>
    );
}