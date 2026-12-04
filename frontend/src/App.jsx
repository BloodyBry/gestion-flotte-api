import { useCallback, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";

import {
    Link,
    Navigate,
    Route,
    Routes,
    useLocation
} from "react-router-dom";

import { seConnecter, seDeconnecter } from "./api";
import { effacerCachePrive } from "./app/privateQueries.js";

import AdminLayout from "./components/AdminLayout";
import DriverLayout from "./components/DriverLayout";
import LoginForm from "./components/LoginForm";
import TruckPanel from "./components/TruckPanel";
import UserPanel from "./components/UserPanel";

import RequireAuth from "./routes/RequireAuth";
import RequireRole from "./routes/RequireRole";

import {
    RemorquesPage,
    CreerRemorquePage,
    DetailRemorquePage
} from "./pages/RemorquePages";

import {
    TrajetsPage,
    DetailTrajetPage
} from "./pages/TrajetPages";
import CreerTrajetPage from "./pages/CreerTrajetPage";

let numeroSession = 0;

function accueilDuRole(role) {
    if (role === "admin") return "/admin";
    if (role === "chauffeur") return "/chauffeur";

    return "/403";
}

function PageConnexion({ session, onLogin, envoi, erreur }) {
    const location = useLocation();

    if (session) {
        const accueil = accueilDuRole(session.utilisateur.role);
        const destination = location.state?.from;

        const destinationAutorisee =
            accueil !== "/403" &&
            typeof destination === "string" &&
            (
                destination === accueil ||
                destination.startsWith(accueil + "/") ||
                destination.startsWith(accueil + "?") ||
                destination.startsWith(accueil + "#")
            );

        return (
            <Navigate
                to={destinationAutorisee ? destination : accueil}
                replace
            />
        );
    }

    return (
        <LoginForm
            onLogin={onLogin}
            envoi={envoi}
            erreur={erreur}
        />
    );
}

export default function App() {
    const [session, setSession] = useState(null);
    const [erreur, setErreur] = useState("");
    const [envoi, setEnvoi] = useState(false);
    const queryClient = useQueryClient();
    const derniereSession = useRef(null);
    const scope = session?.scope;

    const estSessionActive = useCallback((scopeRecherche) =>
        Boolean(derniereSession.current?.active && derniereSession.current.scope === scopeRecherche), []);

    const fermerSession = useCallback((ancienScope) => {
        if (!estSessionActive(ancienScope)) return false;

        derniereSession.current.active = false;
        setSession(null);
        effacerCachePrive(queryClient, ancienScope);
        return true;
    }, [estSessionActive, queryClient]);

    async function gererConnexion(email, motDePasse) {
        setErreur("");
        setEnvoi(true);

        try {
            const resultat = await seConnecter(email, motDePasse);
            const nouveauScope = `${resultat.utilisateur.id}:${++numeroSession}`;
            derniereSession.current = { scope: nouveauScope, active: true };
            setSession({ ...resultat, scope: nouveauScope });
        } catch (error) {
            setErreur(error.message);
        } finally {
            setEnvoi(false);
        }
    }

    async function gererDeconnexion() {
        if (!fermerSession(scope)) return;
        setErreur("");

        try {
            await seDeconnecter(session.refreshToken);
        } catch {
            if (derniereSession.current?.scope === scope) {
                setErreur("Déconnecté de l’interface, mais le serveur n’a pas confirmé la déconnexion.");
            }
        }
    }

    const gererSessionExpiree = useCallback(() => {
        if (fermerSession(scope)) {
            setErreur("Ta session a expiré. Reconnecte-toi.");
        }
    }, [fermerSession, scope]);

    return (
        <Routes>
            <Route
                path="/"
                element={
                    <Navigate
                        to={
                            session
                                ? accueilDuRole(session.utilisateur.role)
                                : "/login"
                        }
                        replace
                    />
                }
            />

            <Route
                path="/login"
                element={
                    <PageConnexion
                        session={session}
                        onLogin={gererConnexion}
                        envoi={envoi}
                        erreur={erreur}
                    />
                }
            />

            <Route element={<RequireAuth session={session} />}>
                <Route
                    element={
                        <RequireRole
                            session={session}
                            role="admin"
                        />
                    }
                >
                    <Route
                        path="/admin"
                        element={
                            <AdminLayout
                                utilisateur={session?.utilisateur}
                                onLogout={gererDeconnexion}
                            />
                        }
                    >
                        <Route
                            index
                            element={
                                <section>
                                    <h2>Accueil administrateur</h2>

                                    <p>
                                        Choisis une rubrique dans le menu
                                        pour gérer la flotte.
                                    </p>
                                </section>
                            }
                        />

                        <Route
                            path="camions"
                            element={
                                <TruckPanel
                                    accessToken={session?.accessToken}
                                    onSessionExpire={gererSessionExpiree}
                                />
                            }
                        />

                        <Route
                            path="trajets"
                            element={
                                <TrajetsPage
                                    session={session}
                                    onSessionExpire={gererSessionExpiree}
                                    basePath="/admin/trajets"
                                    peutCreer
                                />
                            }
                        />

                        <Route
                            path="trajets/nouveau"
                            element={
                                <CreerTrajetPage
                                    session={session}
                                    onSessionExpire={gererSessionExpiree}
                                    estSessionActive={estSessionActive}
                                />
                            }
                        />

                        <Route
                            path="trajets/:id"
                            element={
                                <DetailTrajetPage
                                    session={session}
                                    onSessionExpire={gererSessionExpiree}
                                    estSessionActive={estSessionActive}
                                    basePath="/admin/trajets"
                                />
                            }
                        />

                        <Route
                            path="remorques"
                            element={
                                <RemorquesPage
                                    accessToken={session?.accessToken}
                                    onSessionExpire={gererSessionExpiree}
                                />
                            }
                        />

                        <Route
                            path="remorques/nouveau"
                            element={
                                <CreerRemorquePage
                                    accessToken={session?.accessToken}
                                    onSessionExpire={gererSessionExpiree}
                                />
                            }
                        />

                        <Route
                            path="remorques/:id"
                            element={
                                <DetailRemorquePage
                                    accessToken={session?.accessToken}
                                    onSessionExpire={gererSessionExpiree}
                                />
                            }
                        />

                        <Route
                            path="utilisateurs"
                            element={
                                <UserPanel
                                    accessToken={session?.accessToken}
                                    onSessionExpire={gererSessionExpiree}
                                />
                            }
                        />
                    </Route>
                </Route>

                <Route
                    element={
                        <RequireRole session={session} role="chauffeur" />
                    }
                >
                    <Route
                        path="/chauffeur"
                        element={
                            <DriverLayout
                                utilisateur={session?.utilisateur}
                                onLogout={gererDeconnexion}
                            />
                        }
                    >
                        <Route
                            index
                            element={<p>Tu es dans ton espace chauffeur.</p>}
                        />

                        <Route
                            path="trajets"
                            element={
                                <TrajetsPage
                                    session={session}
                                    onSessionExpire={gererSessionExpiree}
                                    basePath="/chauffeur/trajets"
                                />
                            }
                        />

                        <Route
                            path="trajets/:id"
                            element={
                                <DetailTrajetPage
                                    session={session}
                                    onSessionExpire={gererSessionExpiree}
                                    estSessionActive={estSessionActive}
                                    basePath="/chauffeur/trajets"
                                    peutChangerStatut
                                />
                            }
                        />
                    </Route>
                </Route>

                <Route
                    path="/403"
                    element={
                        <main>
                            <h1>Accès refusé</h1>

                            <p>
                                Ton compte ne permet pas d’accéder
                                à cette page.
                            </p>

                            {session &&
                            session.utilisateur.role !== "admin" &&
                            session.utilisateur.role !== "chauffeur" ? (
                                <button
                                    type="button"
                                    onClick={gererDeconnexion}
                                >
                                    Se déconnecter
                                </button>
                            ) : (
                                <Link to="/">
                                    Retour à mon espace
                                </Link>
                            )}
                        </main>
                    }
                />
            </Route>

            <Route
                path="*"
                element={
                    <main>
                        <h1>Page introuvable</h1>

                        <p>
                            Cette adresse ne correspond à aucune page.
                        </p>

                        <Link to="/">
                            Retour à l’accueil
                        </Link>
                    </main>
                }
            />
        </Routes>
    );
}
