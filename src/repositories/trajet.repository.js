const Trajet = require("../models/trajet.model");
const Chauffeur = require("../models/chauffeur.model");
const Utilisateur = require("../models/utilisateur.model");
const Camion = require("../models/camion.model");
const Remorque = require("../models/remorque.model");

function remplirReferences(requete) {
    return requete
        .populate("camion", "immatriculation marque")
        .populate("remorque", "immatriculation type")
        .populate({
            path: "chauffeur",
            select: "utilisateur numeroPermis telephone",
            populate: {
                path: "utilisateur",
                select: "nom email"
            }
        });
}

function listerTrajets(filtres = {}) {
    return remplirReferences(
        Trajet.find(filtres).sort({ dateDepart: -1 })
    );
}

function obtenirTrajet(id) {
    return remplirReferences(Trajet.findById(id));
}

function obtenirChauffeurDuCompte(utilisateurId) {
    return Chauffeur.findOne({
        utilisateur: utilisateurId
    });
}

async function listerRessources() {
    const [chauffeurs, camions, remorques] = await Promise.all([
        Chauffeur.find().select("numeroPermis utilisateur")
            .populate("utilisateur", "nom role actif"),
        Camion.find().select("immatriculation marque statut archive"),
        Remorque.find().select("immatriculation type statut archive")
    ]);

    return { chauffeurs, camions, remorques };
}

function listerOccupations(periode, { ressources, session } = {}) {
    const filtres = {
        dateDepart: { $lt: periode.dateArriveePrevue },
        dateArriveePrevue: { $gt: periode.dateDepart }
    };

    if (ressources) {
        filtres.$or = [
            { chauffeur: ressources.chauffeur },
            { camion: ressources.camion },
            { remorque: ressources.remorque }
        ];
    }

    return Trajet.find(filtres).select("chauffeur camion remorque").session(session);
}

async function avecTransaction(operation) {
    await Trajet.init();
    return Trajet.db.transaction(operation, {
        readConcern: { level: "snapshot" },
        writeConcern: { w: "majority" }
    });
}

function verrouillerRessource(Modele, id, session) {
    return Modele.findByIdAndUpdate(
        id,
        { $inc: { versionAssignation: 1 } },
        { session, returnDocument: "after", timestamps: false }
    );
}

async function verrouillerRessources(donnees, session) {
    const chauffeur = await Chauffeur.findById(donnees.chauffeur).session(session);
    const compte = chauffeur
        ? await verrouillerRessource(Utilisateur, chauffeur.utilisateur, session)
        : null;
    const camion = await verrouillerRessource(Camion, donnees.camion, session);
    const remorque = await verrouillerRessource(Remorque, donnees.remorque, session);

    return { compte, camion, remorque };
}

function creerTrajet(donnees, session) {
    return new Trajet(donnees).save({ session });
}

function modifierStatut(id, chauffeur, ancienStatut, statut) {
    return remplirReferences(
        Trajet.findOneAndUpdate(
            { _id: id, chauffeur, statut: ancienStatut },
            { $set: { statut } },
            { returnDocument: "after", runValidators: true }
        )
    );
}

function remplacerReleve(id, chauffeur, releve, session) {
    return Trajet.findOneAndUpdate(
        { _id: id, chauffeur, statut: "en_cours" },
        { $set: { releve } },
        { session, returnDocument: "before", runValidators: true }
    );
}

function ajouterKilometrage(Modele, id, difference, session) {
    return Modele.updateOne(
        {
            _id: id,
            kilometrageTotal: {
                $gte: Math.max(0, -difference),
                $lte: Number.MAX_SAFE_INTEGER - Math.max(0, difference)
            }
        },
        { $inc: { kilometrageTotal: difference } },
        { session }
    );
}

async function ajusterKilometrageVehicules(trajet, difference, session) {
    const camion = await ajouterKilometrage(Camion, trajet.camion, difference, session);
    const remorque = await ajouterKilometrage(Remorque, trajet.remorque, difference, session);
    return camion.matchedCount === 1 && remorque.matchedCount === 1;
}

module.exports = {
    listerTrajets,
    obtenirTrajet,
    obtenirChauffeurDuCompte,
    listerRessources,
    listerOccupations,
    avecTransaction,
    verrouillerRessources,
    creerTrajet,
    modifierStatut,
    remplacerReleve,
    ajusterKilometrageVehicules
};
