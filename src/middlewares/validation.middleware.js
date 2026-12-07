function validerRequete(schema, source = "body", { erreursParChamp = false } = {}) {
    return function (req, res, next) {
        const { error, value } = schema.validate(req[source] ?? {}, {
            abortEarly: false,
            allowUnknown: false,
            messages: {
                "any.required":
                    "Le champ {{#label}} est obligatoire",

                "string.base":
                    "Le champ {{#label}} doit être un texte",

                "string.empty":
                    "Le champ {{#label}} ne peut pas être vide",

                "string.email":
                    "Le champ {{#label}} doit être un email valide",

                "string.min":
                    "Le champ {{#label}} doit contenir au moins {{#limit}} caractères",

                "string.max":
                    "Le champ {{#label}} doit contenir au maximum {{#limit}} caractères",

                "object.unknown":
                    "Le champ {{#label}} n'est pas autorisé",

                "object.base":
                    "Le corps de la requête doit être un objet JSON"
            }
        });

        if (error) {
            const erreur = new Error(error.message);
            erreur.status = 400;
            if (erreursParChamp) {
                erreur.champs = Object.fromEntries(
                    error.details
                        .filter((detail) => typeof detail.path[0] === "string")
                        .map((detail) => [detail.path[0], detail.message])
                );
            }

            return next(erreur);
        }

        if (source === "query") {
            res.locals.queryValidee = value;
        } else {
            req.body = value;
        }
        next();
    };
}

module.exports = validerRequete;
