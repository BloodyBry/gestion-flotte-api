const mongoose = require("mongoose");

const trajetSchema = new mongoose.Schema(
    {
        lieuDepart: {
            type: String,
            required: true,
            trim: true
        },
        lieuArrivee: {
            type: String,
            required: true,
            trim: true
        },
        dateDepart: {
            type: Date,
            required: true
        },
        dateArriveePrevue: {
            type: Date,
            required: true,
            validate: {
                validator: function (date) {
                    return date > this.dateDepart;
                },
                message:
                    "La date d’arrivée prévue doit être après la date de départ"
            }
        },
        camion: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Camion",
            required: true
        },
        remorque: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Remorque",
            required: true
        },
        chauffeur: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Chauffeur",
            required: true
        },
        statut: {
            type: String,
            enum: ["a_faire", "en_cours", "termine"],
            default: "a_faire"
        }
    },
    {
        timestamps: true
    }
);

trajetSchema.index({ chauffeur: 1, dateDepart: 1, dateArriveePrevue: 1 });
trajetSchema.index({ camion: 1, dateDepart: 1, dateArriveePrevue: 1 });
trajetSchema.index({ remorque: 1, dateDepart: 1, dateArriveePrevue: 1 });

module.exports = mongoose.model("Trajet", trajetSchema);
