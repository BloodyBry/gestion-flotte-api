import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";

import {
    listerRemorques,
    creerRemorque,
    obtenirRemorque
} from "../api";

export function RemorquesPage({ accessToken, onSessionExpire }) {
    const [remorques, setRemorques] = useState([]);
    const [chargement, setChargement] = useState(true);
    const [erreur, setErreur] = useState("");
    const [actualisation, setActualisation] = useState(0);

    useEffect(() => {
        let actif = true;

        async function charger() {
            setChargement(true);
            setErreur("");

            try {
                const liste = await listerRemorques(accessToken);

                if (actif) {
                    setRemorques(liste);
                }
            } catch (error) {
                if (!actif) return;

                if (error.status === 401) {
                    onSessionExpire();
                } else {
                    setErreur(error.message);
                }
            } finally {
                if (actif) {
                    setChargement(false);
                }
            }
        }

        charger();

        return () => {
            actif = false;
        };
    }, [accessToken, onSessionExpire, actualisation]);

    return (
        <section>
            <h2>Gestion des remorques</h2>

            <p>
                <Link to="/admin/remorques/nouveau">
                    Ajouter une remorque
                </Link>
            </p>

            <button
                type="button"
                onClick={() =>
                    setActualisation((valeur) => valeur + 1)
                }
                disabled={chargement}
            >
                Actualiser les remorques
            </button>

            {chargement && (
                <p role="status">
                    Chargement des remorques…
                </p>
            )}

            {erreur && <p role="alert">{erreur}</p>}

            {!chargement && !erreur && (
                remorques.length === 0 ? (
                    <p>Aucune remorque enregistrée.</p>
                ) : (
                    <ul>
                        {remorques.map((remorque) => (
                            <li key={remorque._id}>
                                <Link
                                    to={`/admin/remorques/${remorque._id}`}
                                >
                                    {remorque.immatriculation}
                                    {" — "}
                                    {remorque.type}
                                </Link>

                                {" — "}
                                {remorque.statut}

                                {remorque.archive
                                    ? " (archivée)"
                                    : ""}
                            </li>
                        ))}
                    </ul>
                )
            )}
        </section>
    );
}

// PAGE 2 : création d’une remorque.
export function CreerRemorquePage({
    accessToken,
    onSessionExpire
}) {
    const navigate = useNavigate();

    const [immatriculation, setImmatriculation] = useState("");
    const [type, setType] = useState("");
    const [kilometrage, setKilometrage] = useState("");

    const [envoi, setEnvoi] = useState(false);
    const [erreur, setErreur] = useState("");

    async function soumettre(event) {
        event.preventDefault();

        setEnvoi(true);
        setErreur("");

        try {
            const remorque = await creerRemorque(accessToken, {
                immatriculation: immatriculation.trim(),
                type: type.trim(),
                kilometrageTotal: Number(kilometrage)
            });

            navigate(
                `/admin/remorques/${remorque._id}`,
                { replace: true }
            );
        } catch (error) {
            if (error.status === 401) {
                onSessionExpire();
            } else {
                setErreur(error.message);
            }
        } finally {
            setEnvoi(false);
        }
    }

    return (
        <section>
            <h2>Créer une remorque</h2>

            <Link to="/admin/remorques">
                Retour à la liste
            </Link>

            <form onSubmit={soumettre}>
                <fieldset disabled={envoi}>
                    <p>
                        <label>
                            Immatriculation
                            <input
                                value={immatriculation}
                                onChange={(event) =>
                                    setImmatriculation(
                                        event.target.value
                                    )
                                }
                                required
                            />
                        </label>
                    </p>

                    <p>
                        <label>
                            Type de remorque
                            <input
                                value={type}
                                onChange={(event) =>
                                    setType(event.target.value)
                                }
                                placeholder="Exemple : plateau"
                                required
                            />
                        </label>
                    </p>

                    <p>
                        <label>
                            Kilométrage total (km)
                            <input
                                type="number"
                                min="0"
                                step="any"
                                value={kilometrage}
                                onChange={(event) =>
                                    setKilometrage(
                                        event.target.value
                                    )
                                }
                                required
                            />
                        </label>
                    </p>

                    <button type="submit">
                        {envoi
                            ? "Création en cours…"
                            : "Créer la remorque"}
                    </button>
                </fieldset>

                {erreur && <p role="alert">{erreur}</p>}
            </form>
        </section>
    );
}

// PAGE 3 : fiche d’une remorque.
export function DetailRemorquePage({
    accessToken,
    onSessionExpire
}) {
    const { id } = useParams();

    const [remorque, setRemorque] = useState(null);
    const [chargement, setChargement] = useState(true);
    const [erreur, setErreur] = useState("");
    const [actualisation, setActualisation] = useState(0);

    useEffect(() => {
        let actif = true;

        async function charger() {
            setChargement(true);
            setRemorque(null);
            setErreur("");

            try {
                const resultat = await obtenirRemorque(
                    accessToken,
                    id
                );

                if (actif) {
                    setRemorque(resultat);
                }
            } catch (error) {
                if (!actif) return;

                if (error.status === 401) {
                    onSessionExpire();
                } else {
                    setErreur(
                        error.status === 404
                            ? "Remorque introuvable."
                            : error.message
                    );
                }
            } finally {
                if (actif) {
                    setChargement(false);
                }
            }
        }

        charger();

        return () => {
            actif = false;
        };
    }, [id, accessToken, onSessionExpire, actualisation]);

    const bonneRemorque = remorque?._id === id;

    const lectureEnCours =
        chargement ||
        (remorque !== null && !bonneRemorque);

    return (
        <section>
            <h2>Fiche de la remorque</h2>

            <p>
                <Link to="/admin/remorques">
                    Retour à la liste
                </Link>
            </p>

            <button
                type="button"
                onClick={() =>
                    setActualisation((valeur) => valeur + 1)
                }
                disabled={lectureEnCours}
            >
                Actualiser la fiche
            </button>

            {lectureEnCours && (
                <p role="status">
                    Chargement de la remorque…
                </p>
            )}

            {erreur && <p role="alert">{erreur}</p>}

            {!lectureEnCours && !erreur && bonneRemorque && (
                <div>
                    <h3>{remorque.immatriculation}</h3>

                    <p>Identifiant : {remorque._id}</p>
                    <p>Type : {remorque.type}</p>

                    <p>
                        Kilométrage : {remorque.kilometrageTotal} km
                    </p>

                    <p>Statut : {remorque.statut}</p>

                    <p>
                        Archivage :{" "}
                        {remorque.archive ? "Oui" : "Non"}
                    </p>
                </div>
            )}
        </section>
    );
}