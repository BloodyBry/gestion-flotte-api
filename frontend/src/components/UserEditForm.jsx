import { useState } from "react";

export default function UserEditForm({ compte, onSave }) {
    const [nom, setNom] = useState(compte.nom);
    const [email, setEmail] = useState(compte.email);
    const [envoi, setEnvoi] = useState(false);
    const [erreur, setErreur] = useState("");
    const [message, setMessage] = useState("");

    async function gererSoumission(event) {
        event.preventDefault();

        setErreur("");
        setMessage("");
        setEnvoi(true);

        try {
            const resultat = await onSave(compte._id, {
                nom: nom.trim(),
                email: email.trim()
            });

            setNom(resultat.nom);
            setEmail(resultat.email);
            setMessage("Compte modifié.");
        } catch (error) {
            setErreur(error.message);
        } finally {
            setEnvoi(false);
        }
    }

    return (
        <form onSubmit={gererSoumission}>
            <h3>Modifier le compte</h3>

            <p>
                <label>
                    Nom<br />
                    <input
                        value={nom}
                        onChange={(event) => setNom(event.target.value)}
                        required
                    />
                </label>
            </p>

            <p>
                <label>
                    Email<br />
                    <input
                        type="email"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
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