import { useState } from "react";
import {
    modifierRemorque,
    modifierArchivageRemorque
} from "../api";

export default function RemorqueFiche({
    remorque,
    accessToken,
    onSessionExpire
}) {
    const [fiche, setFiche] = useState(remorque);
    const [immatriculation, setImmatriculation] = useState(
        remorque.immatriculation
    );
    const [type, setType] = useState(remorque.type);
    const [envoi, setEnvoi] = useState("");
    const [erreur, setErreur] = useState("");
    const [message, setMessage] = useState("");

    function afficherErreur(error) {
        if (error.status === 401) {
            onSessionExpire();
        } else {
            setErreur(error.message);
        }
    }

    async function enregistrer(event) {
        event.preventDefault();

        if (envoi) return;

        setEnvoi("modification");
        setErreur("");
        setMessage("");

        try {
            const resultat = await modifierRemorque(
                accessToken,
                fiche._id,
                {
                    immatriculation: immatriculation.trim(),
                    type: type.trim()
                }
            );

            setFiche(resultat);
            setImmatriculation(resultat.immatriculation);
            setType(resultat.type);
            setMessage("Remorque modifiée.");
        } catch (error) {
            afficherErreur(error);
        } finally {
            setEnvoi("");
        }
    }

    async function changerArchivage() {
        if (envoi) return;

        const action = fiche.archive ? "Désarchiver" : "Archiver";

        const confirmation = window.confirm(
            `${action} la remorque ${fiche.immatriculation} ?`
        );

        if (!confirmation) return;

        setEnvoi("archivage");
        setErreur("");
        setMessage("");

        try {
            const resultat = await modifierArchivageRemorque(
                accessToken,
                fiche._id,
                !fiche.archive
            );

            setFiche(resultat);

            setMessage(
                resultat.archive
                    ? "Remorque archivée."
                    : "Remorque désarchivée."
            );
        } catch (error) {
            afficherErreur(error);
        } finally {
            setEnvoi("");
        }
    }

    return (
        <div>
            <h3>{fiche.immatriculation}</h3>

            <p>Identifiant : {fiche._id}</p>
            <p>Type : {fiche.type}</p>
            <p>Kilométrage : {fiche.kilometrageTotal} km</p>
            <p>Statut : {fiche.statut}</p>
            <p>Archivage : {fiche.archive ? "Oui" : "Non"}</p>

            <form onSubmit={enregistrer}>
                <fieldset disabled={envoi !== ""}>
                    <legend>Modifier la remorque</legend>

                    <p>
                        <label>
                            Immatriculation
                            <input
                                value={immatriculation}
                                onChange={(event) =>
                                    setImmatriculation(event.target.value)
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
                                required
                            />
                        </label>
                    </p>

                    <button type="submit">
                        {envoi === "modification"
                            ? "Enregistrement…"
                            : "Enregistrer les modifications"}
                    </button>
                </fieldset>
            </form>

            <button
                type="button"
                onClick={changerArchivage}
                disabled={envoi !== ""}
            >
                {envoi === "archivage"
                    ? "Modification de l’archivage…"
                    : fiche.archive
                        ? "Désarchiver la remorque"
                        : "Archiver la remorque"}
            </button>

            {message && <p role="status">{message}</p>}
            {erreur && <p role="alert">{erreur}</p>}
        </div>
    );
}