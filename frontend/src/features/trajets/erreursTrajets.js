import { useEffect, useState } from "react";

export function useAttenteRequete(erreur) {
    const [repriseTerminee, setRepriseTerminee] = useState(null);
    const repriseApres = erreur?.repriseApres;

    useEffect(() => {
        if (!repriseApres) return;
        let minuteur;

        function programmerReprise() {
            const delai = Math.max(0, repriseApres - Date.now());
            minuteur = setTimeout(() => {
                if (Date.now() < repriseApres) programmerReprise();
                else setRepriseTerminee(repriseApres);
            }, Math.min(delai, 2_147_483_647));
        }

        programmerReprise();
        return () => clearTimeout(minuteur);
    }, [repriseApres]);

    return Boolean(repriseApres && repriseApres !== repriseTerminee);
}

export function messageErreurTrajet(erreur, attente) {
    if (erreur.status === 404) return "Trajet introuvable.";
    if (erreur.status === 429) {
        if (attente) {
            const heure = new Date(erreur.repriseApres).toLocaleTimeString("fr-FR");
            return `Trop de requêtes. Réessaie à partir de ${heure}.`;
        }
        return "Trop de requêtes. Tu peux réessayer manuellement.";
    }
    return erreur.message;
}

export function masquerTrajets(erreur) {
    return [400, 401, 403, 404].includes(erreur?.status);
}
