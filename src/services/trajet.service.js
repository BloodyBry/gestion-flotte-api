const trajetRepository = require("../repositories/trajet.repository");

const statutsSuivants = { a_faire: "en_cours", en_cours: "termine" };

function erreurHttp(status, message) {
    const erreur = new Error(message);
    erreur.status = status;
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
        if (erreur.code === 20 && erreur.message.includes("Transaction numbers")) {
            const indisponible = erreurHttp(503, "La création d’un trajet nécessite un replica set MongoDB actif.");
            indisponible.expose = true;
            throw indisponible;
        }
        throw erreur;
    }
}

async function modifierStatut(id, utilisateur, statut) {
    if (utilisateur.role !== "chauffeur") {
        throw erreurHttp(403, "Cette action est réservée au chauffeur affecté.");
    }

    const trajet = await obtenirTrajet(id, utilisateur);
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

module.exports = {
    listerTrajets,
    obtenirTrajet,
    listerDisponibilites,
    creerTrajet,
    modifierStatut
};
