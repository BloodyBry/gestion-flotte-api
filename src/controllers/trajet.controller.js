const trajetService = require("../services/trajet.service");

async function listerTrajets(req, res, next) {
    try {
        const trajets = await trajetService.listerTrajets(
            req.utilisateur
        );

        res.status(200).json(trajets);
    } catch (erreur) {
        next(erreur);
    }
}

async function obtenirTrajet(req, res, next) {
    try {
        const trajet = await trajetService.obtenirTrajet(
            req.params.id,
            req.utilisateur
        );

        res.status(200).json(trajet);
    } catch (erreur) {
        next(erreur);
    }
}

async function listerDisponibilites(req, res) {
    const ressources = await trajetService.listerDisponibilites(res.locals.queryValidee);
    res.status(200).json(ressources);
}

async function creerTrajet(req, res) {
    const trajet = await trajetService.creerTrajet(req.body);
    res.status(201).json(trajet);
}

async function modifierStatut(req, res) {
    const trajet = await trajetService.modifierStatut(
        req.params.id, req.utilisateur, req.body.statut
    );
    res.status(200).json(trajet);
}

async function enregistrerReleve(req, res) {
    const trajet = await trajetService.enregistrerReleve(
        req.params.id, req.utilisateur, req.body
    );
    res.status(200).json(trajet);
}

module.exports = {
    listerTrajets,
    obtenirTrajet,
    listerDisponibilites,
    creerTrajet,
    modifierStatut,
    enregistrerReleve
};
