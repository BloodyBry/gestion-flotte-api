import { useState } from "react";

export default function TruckEditForm({ camion, onSave }) {
    const [immatriculation, setImmatriculation] = useState(
        camion.immatriculation
    );
    const [marque, setMarque] = useState(camion.marque);
    const [envoi, setEnvoi] = useState(false);
    const [erreur, setErreur] = useState("");
    const [message, setMessage] = useState("");

    async function gererSoumission(event) {
        event.preventDefault();

        setErreur("");
        setMessage("");
        setEnvoi(true);

        try {
            const resultat = await onSave(camion._id, {
                immatriculation: immatriculation.trim(),
                marque: marque.trim()
            });

            setImmatriculation(resultat.immatriculation);
            setMarque(resultat.marque);
            setMessage("Camion modifié.");
        } catch (error) {
            setErreur(error.message);
        } finally {
            setEnvoi(false);
        }
    }

    return (
        <form onSubmit={gererSoumission}>
            <h3>Modifier le camion</h3>

            <p>
                <label>
                    Immatriculation<br />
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
                    Marque<br />
                    <input
                        value={marque}
                        onChange={(event) => setMarque(event.target.value)}
                        required
                    />
                </label>
            </p>

            <button type="submit" disabled={envoi}>
                {envoi ? "Enregistrement…" : "Enregistrer"}
            </button>

            {erreur && <p role="alert">{erreur}</p>}
            {message && <p role="status">{message}</p>}
        </form>
    );
}