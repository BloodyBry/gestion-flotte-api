import { useId, useReducer, useRef } from "react";
import { lireValeursReleve } from "../../api.js";

const champs = [
    { nom: "startKm", label: "Kilométrage de départ (km)" },
    { nom: "endKm", label: "Kilométrage d’arrivée (km)" },
    { nom: "fuelLitres", label: "Volume de gasoil (L)" },
    { nom: "note", label: "Remarque" }
];

function initialiserReleve(releve) {
    return { valeurs: lireValeursReleve(releve), erreurs: {}, enregistre: false };
}

function reduireReleve(etat, action) {
    switch (action.type) {
        case "FIELD_CHANGED":
            return {
                valeurs: { ...etat.valeurs, [action.champ]: action.valeur },
                erreurs: { ...etat.erreurs, [action.champ]: undefined },
                enregistre: false
            };
        case "VALIDATION_FAILED":
        case "SERVER_FIELD_ERRORS":
            return { ...etat, erreurs: action.erreurs, enregistre: false };
        case "RESET_FROM_SERVER":
            return { ...initialiserReleve(action.releve), enregistre: true };
        default:
            return etat;
    }
}

function validerReleve(valeurs) {
    const erreurs = {};
    const donnees = { note: valeurs.note };

    for (const { nom } of champs) {
        if (nom === "note") continue;

        const valeur = valeurs[nom].trim();
        const nombre = Number(valeur);
        if (valeur === "" || !Number.isFinite(nombre) || nombre < 0) {
            erreurs[nom] = "Saisis un nombre positif ou nul.";
        } else {
            donnees[nom] = nombre;
        }
    }

    if (donnees.endKm <= donnees.startKm) {
        erreurs.endKm = "Le kilométrage d’arrivée doit être supérieur au départ.";
    }
    return { donnees, erreurs };
}

export default function MissionReportForm({
    releve, visible, estSessionActive, enregistrer, isPending, indisponible, erreur
}) {
    const [etat, dispatch] = useReducer(reduireReleve, releve, initialiserReleve);
    const elements = useRef({});
    const prefixe = useId();

    function afficherErreurs(type, erreurs) {
        dispatch({ type, erreurs });
        const premierChamp = champs.find(({ nom }) => erreurs[nom]);
        if (premierChamp) elements.current[premierChamp.nom]?.focus();
    }

    function soumettre(event) {
        event.preventDefault();
        if (isPending || indisponible || !estSessionActive()) return;

        const { donnees, erreurs } = validerReleve(etat.valeurs);
        afficherErreurs("VALIDATION_FAILED", erreurs);
        if (Object.keys(erreurs).length > 0) return;

        enregistrer(donnees, {
            onSuccess(trajet) {
                if (estSessionActive()) dispatch({ type: "RESET_FROM_SERVER", releve: trajet.releve });
            },
            onError(erreurServeur) {
                if (estSessionActive() && erreurServeur.champs) {
                    afficherErreurs("SERVER_FIELD_ERRORS", erreurServeur.champs);
                }
            }
        });
    }

    if (!visible) return null;

    return (
        <form onSubmit={soumettre} noValidate>
            <h3>Relevé chauffeur</h3>
            {champs.map(({ nom, label }) => {
                const id = `${prefixe}-${nom}`;
                const erreurChamp = etat.erreurs[nom];
                const props = {
                    id,
                    name: nom,
                    value: etat.valeurs[nom],
                    readOnly: isPending,
                    "aria-invalid": Boolean(erreurChamp),
                    "aria-describedby": erreurChamp ? `${id}-erreur` : undefined,
                    ref: (element) => { elements.current[nom] = element; },
                    onChange: (event) => dispatch({
                        type: "FIELD_CHANGED", champ: nom, valeur: event.target.value
                    })
                };

                return (
                    <div key={nom}>
                        <label htmlFor={id}>{label}</label>
                        {nom === "note" ? (
                            <textarea {...props} />
                        ) : (
                            <input type="number" min="0" step="any" required {...props} />
                        )}
                        {erreurChamp && <p id={`${id}-erreur`} role="alert">{erreurChamp}</p>}
                    </div>
                );
            })}

            {erreur && <p role="alert">{erreur}</p>}
            {etat.enregistre && <p role="status">Relevé enregistré.</p>}
            <button type="submit" disabled={isPending || indisponible}>
                {isPending ? "Enregistrement du relevé…" : "Enregistrer le relevé"}
            </button>
        </form>
    );
}
