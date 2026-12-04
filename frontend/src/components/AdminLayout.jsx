import { NavLink, Outlet } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { selectTableDensity, setTableDensity } from "../features/ui/uiSlice.js";

export default function AdminLayout({ utilisateur, onLogout }) {
    const dispatch = useDispatch();
    const density = useSelector(selectTableDensity);

    return (
        <main>
            <header>
                <h1>Espace Admin</h1>

                <div className="densite-admin">
                    <label htmlFor="densite-admin">Densité des tableaux</label>
                    <select id="densite-admin" value={density}
                        onChange={(event) => dispatch(setTableDensity(event.target.value))}>
                        <option value="comfortable">Confortable</option>
                        <option value="compact">Compacte</option>
                    </select>
                </div>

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

                {" | "}

                <NavLink to="/admin/trajets">Trajets</NavLink>
            </nav>

            <Outlet />
        </main>
    );
}
