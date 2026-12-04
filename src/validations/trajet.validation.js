const Joi = require("joi");

const champsPeriode = {
    dateDepart: Joi.date().iso().required().messages({
        "date.format": "La date de départ doit être au format ISO."
    }),
    dateArriveePrevue: Joi.date().iso().greater(Joi.ref("dateDepart")).required().messages({
        "date.format": "La date d’arrivée prévue doit être au format ISO.",
        "date.greater": "La date d’arrivée prévue doit être après la date de départ."
    })
};

const identifiant = Joi.string().hex().length(24).lowercase().required().messages({
    "string.hex": "L’identifiant {{#label}} doit contenir 24 caractères hexadécimaux.",
    "string.length": "L’identifiant {{#label}} doit contenir 24 caractères hexadécimaux."
});

const periodeSchema = Joi.object(champsPeriode);

const creationTrajetSchema = periodeSchema.keys({
    lieuDepart: Joi.string().trim().required(),
    lieuArrivee: Joi.string().trim().required(),
    chauffeur: identifiant,
    camion: identifiant,
    remorque: identifiant
});

const statutTrajetSchema = Joi.object({
    statut: Joi.string().valid("a_faire", "en_cours", "termine").required().messages({
        "any.only": "Le statut demandé est inconnu."
    })
});

module.exports = { periodeSchema, creationTrajetSchema, statutTrajetSchema };
