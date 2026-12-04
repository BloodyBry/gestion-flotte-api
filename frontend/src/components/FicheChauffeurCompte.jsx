import { useEffect, useState } from "react";
import { creerFicheChauffeur, listerFichesChauffeurs } from "../api";

export default function FicheChauffeurCompte({ compteId, accessToken, onSessionExpire }) {
    const [fiche, setFiche] = useState(undefined);
    const [numeroPermis, setNumeroPermis] = useState("");
    const [telephone, setTelephone] = useState("");
    const [envoi, setEnvoi] = useState(false);
    const [erreur, setErreur] = useState("");
    const [actualisation, setActualisation] = useState(0);

    useEffect(() => {
        let actif = true;

        async function charger() {
            try {
                const fiches = await listerFichesChauffeurs(accessToken);
                if (actif) setFiche(
                    fiches.find((element) => element.utilisateur?._id === compteId) ?? null
                );
            } catch (error) {
                if (!actif) return;
                if (error.status === 401) onSessionExpire();
                else setErreur(error.message);
            }
        }

        charger();
        return () => {
            actif = false;
        };
    }, [compteId, accessToken, onSessionExpire, actualisation]);

    async function soumettre(event) {
        event.preventDefault();
        if (envoi) return;

        setEnvoi(true);
        setErreur("");
        try {
            const resultat = await creerFicheChauffeur(accessToken, {
                utilisateur: compteId,
                numeroPermis: numeroPermis.trim(),
                telephone: telephone.trim()
            });
            setFiche(resultat);
        } catch (error) {
            if (error.status === 401) onSessionExpire();
            else setErreur(error.message);
        } finally {
            setEnvoi(false);
        }
    }

    if (fiche === undefined) {
        return erreur ? (
            <>
                <p role="alert">{erreur}</p>
                <button type="button" onClick={() => {
                    setErreur("");
                    setActualisation((valeur) => valeur + 1);
                }}>Recharger la fiche chauffeur</button>
            </>
        ) : <p role="status">Chargement de la fiche chauffeur…</p>;
    }

    if (fiche) {
        return (
            <div>
                <h4>Fiche chauffeur</h4>
                <p>Permis : {fiche.numeroPermis}</p>
                <p>Téléphone : {fiche.telephone}</p>
            </div>
        );
    }

    return (
        <form onSubmit={soumettre}>
            <h3>Créer la fiche chauffeur</h3>
            <p>
                <label>
                    Numéro de permis
                    <input required maxLength={50} value={numeroPermis} disabled={envoi}
                        onChange={(event) => setNumeroPermis(event.target.value)} />
                </label>
            </p>
            <p>
                <label>
                    Téléphone
                    <input type="tel" required value={telephone} disabled={envoi}
                        onChange={(event) => setTelephone(event.target.value)} />
                </label>
            </p>
            {erreur && <p role="alert">{erreur}</p>}
            <button type="submit" disabled={envoi}>
                {envoi ? "Enregistrement…" : "Créer la fiche chauffeur"}
            </button>
        </form>
    );
}
