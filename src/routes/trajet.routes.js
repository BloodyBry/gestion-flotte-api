const express = require("express");
const trajetController = require("../controllers/trajet.controller");
const validerRequete = require("../middlewares/validation.middleware");
const {
    periodeSchema,
    creationTrajetSchema,
    statutTrajetSchema
} = require("../validations/trajet.validation");

const {
    verifierAuthentification,
    exigerAdmin
} = require("../middlewares/auth.middleware");

const router = express.Router();

router.use(verifierAuthentification);

router.get("/", trajetController.listerTrajets);
router.get(
    "/disponibilites",
    exigerAdmin,
    validerRequete(periodeSchema, "query"),
    trajetController.listerDisponibilites
);
router.get("/:id", trajetController.obtenirTrajet);
router.post("/", exigerAdmin, validerRequete(creationTrajetSchema), trajetController.creerTrajet);
router.patch("/:id/statut", validerRequete(statutTrajetSchema), trajetController.modifierStatut);

module.exports = router;
