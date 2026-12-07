const trajetRepository = require("../repositories/trajet.repository");
const { calculerDistanceKm, calculerConsommationL100Km } = require("./releve-trajet.calculs");

const statutsSuivants = { a_faire: "en_cours", en_cours: "termine" };

function erreurHttp(status, message) {
    const erreur = new Error(message);
    erreur.status = status;
    return erreur;
}

function normaliserErreurTransaction(erreur, message) {
    const cause = erreur.originalError ?? erreur;
    if (cause.code === 20 && cause.message.includes("Transaction numbers")) {
        const indisponible = erreurHttp(503, message);
        indisponible.expose = true;
        return indisponible;
    }
    return erreur;
}

function verifierRole(utilisateur) {
    if (!["admin", "chauffeur"].includes(utilisateur.role)) {
        throw erreurHttp(403, "Accès refusé");
    }
}

async function listerTrajets(utilisateur) {
    verifierRole(utilisateur);

    if (utilisateur.role === "admin") {
        return trajetRepository.listerTrajets();
    }

    const chauffeur = await trajetRepository.obtenirChauffeurDuCompte(
        utilisateur._id
    );

    if (!chauffeur) {
        return [];
    }

    return trajetRepository.listerTrajets({
        chauffeur: chauffeur._id
    });
}

async function obtenirTrajet(id, utilisateur) {
    verifierRole(utilisateur);

    if (!/^[a-fA-F0-9]{24}$/.test(id)) {
        throw erreurHttp(400, "Identifiant trajet invalide");
    }

    const trajet = await trajetRepository.obtenirTrajet(id);

    if (!trajet) {
        throw erreurHttp(404, "Trajet introuvable");
    }

    if (utilisateur.role === "chauffeur") {
        const chauffeur =
            await trajetRepository.obtenirChauffeurDuCompte(
                utilisateur._id
            );

        if (
            !chauffeur ||
            String(trajet.chauffeur?._id) !== String(chauffeur._id)
        ) {
            throw erreurHttp(403, "Accès refusé à ce trajet");
        }
    }

    return trajet;
}

function compteDisponible(compte) {
    return compte?.role === "chauffeur" && compte.actif === true;
}

function vehiculeDisponible(vehicule) {
    return vehicule && !vehicule.archive && vehicule.statut !== "maintenance";
}

async function obtenirOccupations(periode, options) {
    const trajets = await trajetRepository.listerOccupations(periode, options);
    const occupations = {
        chauffeur: new Set(),
        camion: new Set(),
        remorque: new Set()
    };

    for (const trajet of trajets) {
        occupations.chauffeur.add(String(trajet.chauffeur));
        occupations.camion.add(String(trajet.camion));
        occupations.remorque.add(String(trajet.remorque));
    }

    return occupations;
}

async function listerDisponibilites(periode) {
    const [ressources, occupations] = await Promise.all([
        trajetRepository.listerRessources(),
        obtenirOccupations(periode)
    ]);

    return {
        chauffeurs: ressources.chauffeurs
            .filter((chauffeur) =>
                compteDisponible(chauffeur.utilisateur)
                && !occupations.chauffeur.has(String(chauffeur._id))
            )
            .map(({ _id, numeroPermis, utilisateur }) => ({
                _id, numeroPermis, nom: utilisateur.nom
            })),
        camions: ressources.camions
            .filter((camion) =>
                vehiculeDisponible(camion) && !occupations.camion.has(String(camion._id))
            )
            .map(({ _id, immatriculation, marque }) => ({ _id, immatriculation, marque })),
        remorques: ressources.remorques
            .filter((remorque) =>
                vehiculeDisponible(remorque) && !occupations.remorque.has(String(remorque._id))
            )
            .map(({ _id, immatriculation, type }) => ({ _id, immatriculation, type }))
    };
}

async function creerTrajet(donnees) {
    try {
        return await trajetRepository.avecTransaction(async (session) => {
            const { compte, camion, remorque } =
                await trajetRepository.verrouillerRessources(donnees, session);

            if (!compteDisponible(compte)) {
                throw erreurHttp(409, "Le chauffeur sélectionné doit avoir un compte actif.");
            }
            if (!vehiculeDisponible(camion)) {
                throw erreurHttp(409, "Le camion sélectionné est introuvable, archivé ou en maintenance.");
            }
            if (!vehiculeDisponible(remorque)) {
                throw erreurHttp(409, "La remorque sélectionnée est introuvable, archivée ou en maintenance.");
            }

            const occupations = await obtenirOccupations(donnees, { ressources: donnees, session });
            if (occupations.chauffeur.has(donnees.chauffeur)) {
                throw erreurHttp(409, "Ce chauffeur est déjà affecté sur cette période.");
            }
            if (occupations.camion.has(donnees.camion)) {
                throw erreurHttp(409, "Ce camion est déjà affecté sur cette période.");
            }
            if (occupations.remorque.has(donnees.remorque)) {
                throw erreurHttp(409, "Cette remorque est déjà affectée sur cette période.");
            }

            return trajetRepository.creerTrajet(donnees, session);
        });
    } catch (erreur) {
        throw normaliserErreurTransaction(erreur, "La création d’un trajet nécessite un replica set MongoDB actif.");
    }
}

function obtenirTrajetDuChauffeur(id, utilisateur) {
    if (utilisateur.role !== "chauffeur") {
        throw erreurHttp(403, "Cette action est réservée au chauffeur affecté.");
    }
    return obtenirTrajet(id, utilisateur);
}

async function modifierStatut(id, utilisateur, statut) {
    const trajet = await obtenirTrajetDuChauffeur(id, utilisateur);
    if (statutsSuivants[trajet.statut] !== statut) {
        throw erreurHttp(409, "Cette transition de statut n’est pas autorisée.");
    }

    const trajetModifie = await trajetRepository.modifierStatut(
        id, trajet.chauffeur._id, trajet.statut, statut
    );
    if (!trajetModifie) {
        throw erreurHttp(409, "Le trajet a changé. Actualisez la fiche avant de réessayer.");
    }

    return trajetModifie;
}

async function enregistrerReleve(id, utilisateur, donnees) {
    const trajet = await obtenirTrajetDuChauffeur(id, utilisateur);
    if (trajet.statut !== "en_cours") {
        throw erreurHttp(409, "Le relevé peut être enregistré pendant un trajet en cours.");
    }

    const distanceKm = calculerDistanceKm(donnees.kilometrageDepart, donnees.kilometrageArrivee);
    const consommationL100Km = calculerConsommationL100Km(donnees.gasoilLitres, distanceKm);
    if (!Number.isFinite(consommationL100Km)) {
        const message = "La consommation calculée est trop élevée pour ces valeurs.";
        const erreur = erreurHttp(400, message);
        erreur.champs = { gasoilLitres: message };
        throw erreur;
    }
    const releve = { ...donnees, distanceKm, consommationL100Km };

    try {
        await trajetRepository.avecTransaction(async (session) => {
            const ancienTrajet = await trajetRepository.remplacerReleve(id, trajet.chauffeur._id, releve, session);
            if (!ancienTrajet) {
                throw erreurHttp(409, "Le trajet a changé. Actualisez la fiche avant de réessayer.");
            }

            // Seule la différence avec le relevé précédent compte dans les totaux.
            const difference = distanceKm - (ancienTrajet.releve?.distanceKm ?? 0);
            if (difference !== 0) {
                const totauxMisAJour = await trajetRepository.ajusterKilometrageVehicules(ancienTrajet, difference, session);
                if (!totauxMisAJour) {
                    throw erreurHttp(409, "Le kilométrage des véhicules n’a pas pu être actualisé.");
                }
            }
        });
    } catch (erreur) {
        throw normaliserErreurTransaction(erreur, "L’enregistrement du relevé nécessite un replica set MongoDB actif.");
    }

    return obtenirTrajetDuChauffeur(id, utilisateur);
}

module.exports = {
    listerTrajets,
    obtenirTrajet,
    listerDisponibilites,
    creerTrajet,
    modifierStatut,
    enregistrerReleve
};
