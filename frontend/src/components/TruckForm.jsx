import { useState } from "react";

export default function TruckForm({ onCreate }) {
    const [immatriculation, setImmatriculation] = useState("");
    const [marque, setMarque] = useState("");
    const [kilometrage, setKilometrage] = useState("");
    const [envoi, setEnvoi] = useState(false);
    const [erreur, setErreur] = useState("");
    const [message, setMessage] = useState("");

    async function gererSoumission(event) {
        event.preventDefault();

        setErreur("");
        setMessage("");
        setEnvoi(true);

        try {
            await onCreate({
                immatriculation: immatriculation.trim(),
                marque: marque.trim(),
                kilometrageTotal: Number(kilometrage)
            });

            setImmatriculation("");
            setMarque("");
            setKilometrage("");
            setMessage("Camion créé.");
        } catch (error) {
            setErreur(error.message);
        } finally {
            setEnvoi(false);
        }
    }

    return (
        <form onSubmit={gererSoumission}>
            <h3>Créer un camion</h3>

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

            <p>
                <label>
                    Kilométrage total<br />
                    <input
                        type="number"
                        min="0"
                        value={kilometrage}
                        onChange={(event) =>
                            setKilometrage(event.target.value)
                        }
                        required
                    />
                </label>
            </p>

            <button type="submit" disabled={envoi}>
                {envoi ? "Création en cours…" : "Créer le camion"}
            </button>

            {erreur && <p role="alert">{erreur}</p>}
            {message && <p role="status">{message}</p>}
        </form>
    );
}