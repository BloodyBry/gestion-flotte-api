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

const nombreReleve = Joi.number().strict().min(0).required().messages({
    "number.base": "Saisis un nombre fini.",
    "number.infinity": "Saisis un nombre fini.",
    "number.min": "La valeur doit être positive ou nulle.",
    "any.required": "Ce champ est obligatoire."
});

const releveTrajetSchema = Joi.object({
    kilometrageDepart: nombreReleve,
    kilometrageArrivee: nombreReleve.greater(Joi.ref("kilometrageDepart")).messages({
        "number.greater": "Le kilométrage d’arrivée doit être supérieur au départ."
    }),
    gasoilLitres: nombreReleve,
    remarque: Joi.string().trim().allow("").default("")
});

module.exports = { periodeSchema, creationTrajetSchema, statutTrajetSchema, releveTrajetSchema };
