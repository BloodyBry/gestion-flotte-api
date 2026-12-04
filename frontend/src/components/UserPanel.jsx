import { useEffect, useState } from "react";

import {
    listerUtilisateurs,
    creerUtilisateur,
    modifierStatutUtilisateur,
    modifierUtilisateur
} from "../api";

import UserForm from "./UserForm";
import UserList from "./UserList";
import UserEditForm from "./UserEditForm";
import FicheChauffeurCompte from "./FicheChauffeurCompte";

export default function UserPanel({
    accessToken,
    onSessionExpire
}) {
    const [comptes, setComptes] = useState(null);
    const [chargement, setChargement] = useState(false);
    const [erreur, setErreur] = useState("");
    const [actualisation, setActualisation] = useState(0);

    const [filtre, setFiltre] = useState("tous");
    const [selectionId, setSelectionId] = useState(null);

    const [envoiStatut, setEnvoiStatut] = useState(false);
    const [erreurStatut, setErreurStatut] = useState("");

    useEffect(() => {
        let actif = true;

        async function lireUtilisateurs() {
            setChargement(true);
            setErreur("");

            try {
                const liste = await listerUtilisateurs(accessToken);

                if (actif) {
                    setComptes(liste);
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

        lireUtilisateurs();

        return () => {
            actif = false;
        };
    }, [accessToken, onSessionExpire, actualisation]);

    function chargerUtilisateurs() {
        setActualisation((valeur) => valeur + 1);
    }

    async function ajouterChauffeur(donnees) {
        try {
            await creerUtilisateur(accessToken, donnees);
        } catch (error) {
            if (error.status === 401) {
                onSessionExpire();
            }

            throw error;
        }

        setFiltre("tous");
        chargerUtilisateurs();
    }

    async function changerStatut(compte) {
        setEnvoiStatut(true);
        setErreurStatut("");

        try {
            const resultat = await modifierStatutUtilisateur(
                accessToken,
                compte._id,
                !compte.actif
            );

            setComptes((liste) =>
                liste.map((element) =>
                    element._id === compte._id
                        ? { ...element, actif: resultat.actif }
                        : element
                )
            );
        } catch (error) {
            if (error.status === 401) {
                onSessionExpire();
            } else {
                setErreurStatut(error.message);
            }
        } finally {
            setEnvoiStatut(false);
        }
    }

    async function enregistrerChauffeur(id, donnees) {
        try {
            const resultat = await modifierUtilisateur(
                accessToken,
                id,
                donnees
            );

            setComptes((liste) =>
                liste.map((compte) =>
                    compte._id === id
                        ? {
                            ...compte,
                            nom: resultat.nom,
                            email: resultat.email
                        }
                        : compte
                )
            );

            return resultat;
        } catch (error) {
            if (error.status === 401) {
                onSessionExpire();
            }

            throw error;
        }
    }

    const comptesVisibles = (comptes ?? []).filter((compte) => {
        if (filtre === "actifs") {
            return compte.actif === true;
        }

        if (filtre === "suspendus") {
            return compte.actif === false;
        }

        return true;
    });

    const compteSelectionne = comptesVisibles.find(
        (compte) => compte._id === selectionId
    );

    return (
        <section>
            <h2>Gestion des utilisateurs</h2>

            <button
                type="button"
                onClick={chargerUtilisateurs}
                disabled={chargement}
            >
                Actualiser les utilisateurs
            </button>

            {chargement && (
                <p role="status">
                    Chargement des utilisateurs…
                </p>
            )}

            {erreur && (
                <p role="alert">{erreur}</p>
            )}

            {!chargement && !erreur && comptes !== null && (
                <section>
                    <h2>Comptes chauffeurs</h2>

                    <UserForm onCreate={ajouterChauffeur} />

                    <label htmlFor="filtre-comptes">
                        État du compte :
                    </label>

                    <select
                        id="filtre-comptes"
                        value={filtre}
                        onChange={(event) =>
                            setFiltre(event.target.value)
                        }
                    >
                        <option value="tous">Tous</option>
                        <option value="actifs">Actifs</option>
                        <option value="suspendus">Suspendus</option>
                    </select>

                    <UserList
                        comptes={comptesVisibles}
                        compteSelectionneId={selectionId}
                        onSelect={setSelectionId}
                    />

                    {compteSelectionne && (
                        <div>
                            <h3>{compteSelectionne.nom}</h3>

                            <p>
                                Email : {compteSelectionne.email}
                            </p>

                            <p>
                                Rôle : {compteSelectionne.role}
                            </p>

                            <p>
                                État :{" "}
                                {compteSelectionne.actif
                                    ? "Actif"
                                    : "Suspendu"}
                            </p>

                            <UserEditForm
                                key={compteSelectionne._id}
                                compte={compteSelectionne}
                                onSave={enregistrerChauffeur}
                            />

                            <button
                                type="button"
                                onClick={() =>
                                    changerStatut(compteSelectionne)
                                }
                                disabled={envoiStatut}
                            >
                                {envoiStatut
                                    ? "Modification en cours…"
                                    : compteSelectionne.actif
                                        ? "Suspendre le compte"
                                        : "Réactiver le compte"}
                            </button>

                            {erreurStatut && (
                                <p role="alert">
                                    {erreurStatut}
                                </p>
                            )}

                            <FicheChauffeurCompte
                                key={`fiche-${compteSelectionne._id}`}
                                compteId={compteSelectionne._id}
                                accessToken={accessToken}
                                onSessionExpire={onSessionExpire}
                            />
                        </div>
                    )}
                </section>
            )}
        </section>
    );
}
