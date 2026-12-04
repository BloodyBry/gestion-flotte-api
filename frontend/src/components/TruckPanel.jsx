import { useEffect, useState } from "react";

import {
    listerCamions,
    creerCamion,
    modifierCamion,
    modifierArchivageCamion
} from "../api";

import TruckList from "./TruckList";
import TruckForm from "./TruckForm";
import TruckEditForm from "./TruckEditForm";

export default function TruckPanel({ accessToken, onSessionExpire }) {
    const [camions, setCamions] = useState(null);
    const [chargement, setChargement] = useState(false);
    const [erreur, setErreur] = useState("");

    const [filtre, setFiltre] = useState("tous");
    const [selectionId, setSelectionId] = useState(null);

    const [envoiArchivage, setEnvoiArchivage] = useState(false);
    const [erreurArchivage, setErreurArchivage] = useState("");
    const [actualisation, setActualisation] = useState(0);

    useEffect(() => {
        let actif = true;

        async function lireCamions() {
            setChargement(true);
            setErreur("");
            setErreurArchivage("");

            try {
                const liste = await listerCamions(accessToken);

                if (actif) {
                    setCamions(liste);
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

        lireCamions();

        return () => {
            actif = false;
        };
    }, [accessToken, onSessionExpire, actualisation]);

    function chargerCamions() {
        setActualisation((valeur) => valeur + 1);
    }

    // Créer un camion et l’ajouter à la liste.
    async function ajouterCamion(donnees) {
        try {
            const nouveauCamion = await creerCamion(
                accessToken,
                donnees
            );

            setCamions((liste) => [...(liste ?? []), nouveauCamion]);

            setFiltre("tous");
            setSelectionId(nouveauCamion._id);
            setErreurArchivage("");

            return nouveauCamion;
        } catch (error) {
            if (error.status === 401) {
                onSessionExpire();
            }

            throw error;
        }
    }

    // Enregistrer la modification d’un camion.
    async function enregistrerCamion(id, donnees) {
        try {
            const resultat = await modifierCamion(
                accessToken,
                id,
                donnees
            );

            setCamions((liste) =>
                liste.map((camion) =>
                    camion._id === id ? resultat : camion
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

    // Archiver ou désarchiver après confirmation.
    async function changerArchivage(camion) {
        const archive = !camion.archive;
        const action = archive ? "Archiver" : "Désarchiver";

        const confirmation = window.confirm(
            `${action} le camion ${camion.immatriculation} ?`
        );

        if (!confirmation) {
            return;
        }

        setEnvoiArchivage(true);
        setErreurArchivage("");

        try {
            const resultat = await modifierArchivageCamion(
                accessToken,
                camion._id,
                archive
            );

            setCamions((liste) =>
                liste.map((element) =>
                    element._id === camion._id ? resultat : element
                )
            );

            setFiltre("tous");
        } catch (error) {
            if (error.status === 401) {
                onSessionExpire();
            } else {
                setErreurArchivage(error.message);
            }
        } finally {
            setEnvoiArchivage(false);
        }
    }

    function selectionnerCamion(id) {
        setSelectionId(id);
        setErreurArchivage("");
    }

    // Filtrer les données déjà chargées.
    const camionsVisibles = (camions ?? []).filter((camion) => {
        if (filtre === "nonArchives") {
            return camion.archive !== true;
        }

        if (filtre === "archives") {
            return camion.archive === true;
        }

        return true;
    });

    // Retrouver le camion sélectionné.
    const camionSelectionne = camionsVisibles.find(
        (camion) => camion._id === selectionId
    );

    return (
        <section>
            <button
                type="button"
                onClick={chargerCamions}
                disabled={chargement}
            >
                Actualiser les camions
            </button>

            {chargement && (
                <p role="status">Chargement des camions…</p>
            )}

            {erreur && <p role="alert">{erreur}</p>}

            {!chargement && !erreur && camions !== null && (
                <div>
                    <h2>Liste des camions</h2>

                    <TruckForm onCreate={ajouterCamion} />

                    <p>
                        <label htmlFor="filtre-camions">
                            Archivage :{" "}
                        </label>

                        <select
                            id="filtre-camions"
                            value={filtre}
                            onChange={(event) =>
                                setFiltre(event.target.value)
                            }
                        >
                            <option value="tous">Tous</option>
                            <option value="nonArchives">
                                Non archivés
                            </option>
                            <option value="archives">Archivés</option>
                        </select>
                    </p>

                    <TruckList
                        camions={camionsVisibles}
                        selectionId={selectionId}
                        onSelect={selectionnerCamion}
                    />

                    {camionSelectionne && (
                        <div>
                            <h3>Fiche du camion</h3>

                            <p>
                                Immatriculation :{" "}
                                {camionSelectionne.immatriculation}
                            </p>

                            <p>
                                Marque : {camionSelectionne.marque}
                            </p>

                            <p>
                                Kilométrage :{" "}
                                {camionSelectionne.kilometrageTotal} km
                            </p>

                            <p>
                                Statut : {camionSelectionne.statut}
                            </p>

                            <p>
                                Archivage :{" "}
                                {camionSelectionne.archive ? "Oui" : "Non"}
                            </p>

                            <TruckEditForm
                                key={camionSelectionne._id}
                                camion={camionSelectionne}
                                onSave={enregistrerCamion}
                            />

                            <button
                                type="button"
                                onClick={() =>
                                    changerArchivage(camionSelectionne)
                                }
                                disabled={envoiArchivage}
                            >
                                {envoiArchivage
                                    ? "Modification en cours…"
                                    : camionSelectionne.archive
                                        ? "Désarchiver le camion"
                                        : "Archiver le camion"}
                            </button>

                            {erreurArchivage && (
                                <p role="alert">{erreurArchivage}</p>
                            )}
                        </div>
                    )}
                </div>
            )}
        </section>
    );
}