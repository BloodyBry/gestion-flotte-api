const assert = require("node:assert/strict");
const { randomBytes, randomUUID } = require("node:crypto");
const { once } = require("node:events");
const test = require("node:test");
const bcrypt = require("bcrypt");
const mongoose = require("mongoose");
const Camion = require("../src/models/camion.model");
const Remorque = require("../src/models/remorque.model");
const Chauffeur = require("../src/models/chauffeur.model");
const Utilisateur = require("../src/models/utilisateur.model");
const Trajet = require("../src/models/trajet.model");

const motDePasse = randomUUID();

function donneesTrajet(ressources, heure = 8) {
    return {
        ...ressources,
        lieuDepart: "Youssoufia",
        lieuArrivee: "Safi",
        dateDepart: new Date(Date.UTC(2031, 0, 1, heure)).toISOString(),
        dateArriveePrevue: new Date(Date.UTC(2031, 0, 1, heure + 2)).toISOString()
    };
}

function urlDisponibilites({ dateDepart, dateArriveePrevue }) {
    return "/trajets/disponibilites?" + new URLSearchParams({ dateDepart, dateArriveePrevue });
}

async function preparerDonnees() {
    await Promise.all([Camion.init(), Remorque.init(), Chauffeur.init(), Utilisateur.init(), Trajet.init()]);
    const hash = await bcrypt.hash(motDePasse, 4);
    const admin = await Utilisateur.create({
        nom: "Admin recette", email: "admin@example.test", motDePasse: hash, role: "admin"
    });
    const groupes = [];

    for (let i = 0; i < 4; i++) {
        const compte = await Utilisateur.create({
            nom: `Chauffeur ${i}`, email: `chauffeur${i}@example.test`,
            motDePasse: hash, actif: i !== 3
        });
        const chauffeur = await Chauffeur.create({
            utilisateur: compte._id, numeroPermis: `PERMIS-${i}`, telephone: "0600000000"
        });
        const camion = await Camion.create({
            immatriculation: `CAM-${i}`, marque: "Recette", kilometrageTotal: 0,
            archive: i === 3
        });
        const remorque = await Remorque.create({
            immatriculation: `REM-${i}`, type: "Plateau", kilometrageTotal: 0,
            statut: i === 3 ? "maintenance" : "disponible"
        });
        groupes.push({
            compte,
            ressources: {
                chauffeur: String(chauffeur._id),
                camion: String(camion._id),
                remorque: String(remorque._id)
            }
        });
    }
    return { admin, groupes };
}

test("Trajets sur l’API Express, avec MongoDB et Redis réels", { timeout: 45000 }, async (t) => {
    const { TEST_MONGO_URI, TEST_REDIS_URL, TEST_MONGO_STANDALONE_URI } = process.env;
    assert.ok(TEST_MONGO_URI && TEST_REDIS_URL, "Renseigner TEST_MONGO_URI et TEST_REDIS_URL (services de recette).");

    process.env.REDIS_URL = TEST_REDIS_URL;
    process.env.JWT_SECRET = randomBytes(32).toString("hex");
    process.env.JWT_REFRESH_SECRET = randomBytes(32).toString("hex");
    process.env.JWT_EXPIRES_IN = "15m";
    process.env.JWT_REFRESH_EXPIRES_IN = "1h";
    process.env.API_V1_SUNSET = "2031-01-01T00:00:00Z";
    process.env.RATE_LIMIT_MAX = "1000";
    process.env.SLOW_DOWN_AFTER = "1000";
    const { redisClient } = require("../src/config/redis");
    const nomBase = "fleettrack_test_" + randomUUID().replaceAll("-", "");
    let serveur;

    t.after(async () => {
        if (serveur) await new Promise((resolve) => serveur.close(resolve));
        if (redisClient.isOpen) redisClient.destroy();
        try {
            if (mongoose.connection.name === nomBase && mongoose.connection.readyState === 1) {
                await mongoose.connection.dropDatabase();
            }
        } finally {
            await mongoose.disconnect();
        }
    });

    await mongoose.connect(TEST_MONGO_URI, { dbName: nomBase, serverSelectionTimeoutMS: 5000 });
    const { admin, groupes } = await preparerDonnees();
    await redisClient.connect();
    serveur = require("../src/app").listen(0, "127.0.0.1");
    await once(serveur, "listening");
    const racine = `http://127.0.0.1:${serveur.address().port}/api/v2`;

    async function appeler(chemin, { token, methode = "GET", donnees } = {}) {
        const reponse = await fetch(racine + chemin, {
            method: methode,
            headers: {
                ...(token && { Authorization: `Bearer ${token}` }),
                ...(donnees && { "Content-Type": "application/json" })
            },
            body: donnees && JSON.stringify(donnees)
        });
        return { status: reponse.status, corps: await reponse.json() };
    }

    async function connecter(compte) {
        const reponse = await appeler("/auth/login", {
            methode: "POST", donnees: { email: compte.email, motDePasse }
        });
        assert.equal(reponse.status, 200);
        return reponse.corps.accessToken;
    }

    const tokenAdmin = await connecter(admin);
    const tokenChauffeur = await connecter(groupes[0].compte);
    const tokenAutre = await connecter(groupes[1].compte);
    const [premier, deuxieme, , indisponible] = groupes.map((groupe) => groupe.ressources);
    const donnees = donneesTrajet(premier);
    const creer = (corps) => appeler("/trajets", { token: tokenAdmin, methode: "POST", donnees: corps });
    let trajetId;

    await t.test("Validation, disponibilité réelle et création confirmée", async () => {
        const url = urlDisponibilites(donnees);
        assert.equal((await appeler(url)).status, 401);
        assert.equal((await appeler(url, { token: tokenChauffeur })).status, 403);
        assert.equal((await appeler("/trajets/disponibilites", { token: tokenAdmin })).status, 400);
        assert.equal((await creer({ ...donnees, dateArriveePrevue: donnees.dateDepart })).status, 400);
        assert.equal((await creer({ ...donnees, camion: "invalide" })).status, 400);
        assert.equal((await creer({ ...donnees, statut: "termine" })).status, 400);

        const avant = await appeler(url, { token: tokenAdmin });
        assert.equal(avant.status, 200);
        for (const ressource of ["chauffeur", "camion", "remorque"]) {
            const ids = avant.corps[ressource + "s"].map((element) => element._id);
            assert.ok(ids.includes(premier[ressource]));
            assert.ok(!ids.includes(indisponible[ressource]));
            const refus = await creer({ ...donnees, [ressource]: indisponible[ressource] });
            assert.equal(refus.status, 409, refus.corps.message);
            assert.match(refus.corps.message, new RegExp(ressource, "i"));
        }

        const creation = await creer(donnees);
        assert.equal(creation.status, 201, creation.corps.message);
        assert.equal(creation.corps.statut, "a_faire");
        trajetId = creation.corps._id;
        const apres = await appeler(url, { token: tokenAdmin });
        assert.equal(apres.status, 200);
        for (const ressource of ["chauffeur", "camion", "remorque"]) {
            assert.ok(!apres.corps[ressource + "s"].some((element) => element._id === premier[ressource]));
        }

        const chevauchement = await creer(donneesTrajet({ ...premier, chauffeur: premier.chauffeur.toUpperCase() }, 9));
        assert.equal(chevauchement.status, 409);
        assert.match(chevauchement.corps.message, /déjà affecté/);
        assert.equal((await creer(donneesTrajet(premier, 10))).status, 201);
        assert.equal(await Trajet.countDocuments(), 2);
    });

    await t.test("Propriété du trajet, refus Admin et progression conditionnelle", async () => {
        const detail = "/trajets/" + trajetId;
        const changer = (token, statut) => appeler(detail + "/statut", {
            token, methode: "PATCH", donnees: { statut }
        });
        assert.equal((await appeler("/trajets", {
            token: tokenChauffeur, methode: "POST", donnees
        })).status, 403);
        assert.equal((await appeler("/utilisateurs", { token: tokenChauffeur })).status, 403);
        assert.equal((await appeler(detail, { token: tokenAutre })).status, 403);
        assert.equal((await changer(tokenAutre, "en_cours")).status, 403);
        assert.equal((await changer(tokenAdmin, "en_cours")).status, 403);
        assert.equal((await appeler("/trajets/" + new mongoose.Types.ObjectId(), { token: tokenAdmin })).status, 404);
        assert.equal((await appeler("/trajets/incorrect", { token: tokenAdmin })).status, 400);

        const liste = await appeler("/trajets", { token: tokenChauffeur });
        assert.equal(liste.status, 200);
        assert.equal(liste.corps.length, 2);
        assert.ok(liste.corps.every((trajet) => trajet.chauffeur._id === premier.chauffeur));
        assert.deepEqual((await appeler("/trajets", { token: tokenAutre })).corps, []);

        assert.equal((await changer(tokenChauffeur, "termine")).status, 409);
        assert.equal((await appeler(detail, { token: tokenChauffeur })).corps.statut, "a_faire");
        const departs = await Promise.all([
            changer(tokenChauffeur, "en_cours"), changer(tokenChauffeur, "en_cours")
        ]);
        assert.deepEqual(departs.map((resultat) => resultat.status).sort(), [200, 409]);
        const fin = await changer(tokenChauffeur, "termine");
        assert.equal(fin.status, 200);
        assert.equal(fin.corps.statut, "termine");
        assert.equal((await changer(tokenChauffeur, "a_faire")).status, 409);
        assert.equal((await creer(donnees)).status, 409);
        assert.equal((await appeler("/trajets", { token: "invalide" })).status, 401);
    });

    await t.test("Deux créations concurrentes, avec une seule ressource partagée", async () => {
        for (const [index, ressource] of ["chauffeur", "camion", "remorque"].entries()) {
            const premierTrajet = donneesTrajet(premier, 24 + 4 * index);
            const autreTrajet = donneesTrajet({ ...deuxieme, [ressource]: premier[ressource] }, 25 + 4 * index);
            const avant = await Trajet.countDocuments();
            const reponses = await Promise.all([creer(premierTrajet), creer(autreTrajet)]);
            assert.deepEqual(reponses.map((resultat) => resultat.status).sort(), [201, 409]);
            assert.match(reponses.find((resultat) => resultat.status === 409).corps.message, new RegExp(ressource));
            assert.equal(await Trajet.countDocuments(), avant + 1);
        }

        const reponses = await Promise.all([
            creer(donneesTrajet(premier, 48)), creer(donneesTrajet(deuxieme, 48))
        ]);
        assert.deepEqual(reponses.map((resultat) => resultat.status), [201, 201]);
    });

    await t.test("Un compte actif devient assignable après création de sa fiche", async () => {
        const compte = await appeler("/utilisateurs", {
            token: tokenAdmin, methode: "POST", donnees: {
                nom: "Chauffeur sans fiche", email: "nouveau@example.test", motDePasse
            }
        });
        assert.equal(compte.status, 201);

        const url = urlDisponibilites(donneesTrajet(premier, 12));
        const avant = await appeler(url, { token: tokenAdmin });
        assert.equal(avant.status, 200);
        assert.ok(!avant.corps.chauffeurs.some((chauffeur) => chauffeur.nom === compte.corps.nom));

        const fiche = await appeler("/chauffeurs", {
            token: tokenAdmin, methode: "POST", donnees: {
                utilisateur: compte.corps.id, numeroPermis: "PERMIS-NOUVEAU", telephone: "0600000010"
            }
        });
        assert.equal(fiche.status, 201, fiche.corps.message);
        assert.equal(fiche.corps.utilisateur._id, compte.corps.id);

        const fiches = await appeler("/chauffeurs", { token: tokenAdmin });
        assert.ok(fiches.corps.some((element) => element._id === fiche.corps._id));
        const apres = await appeler(url, { token: tokenAdmin });
        assert.equal(apres.status, 200);
        assert.ok(apres.corps.chauffeurs.some((chauffeur) => chauffeur._id === fiche.corps._id));
    });

    await t.test("Le relevé est validé et ajuste le kilométrage une seule fois", async () => {
        const creation = await creer(donneesTrajet(premier, 60));
        assert.equal(creation.status, 201, creation.corps.message);
        const detail = "/trajets/" + creation.corps._id;
        const valeurs = {
            kilometrageDepart: 1000, kilometrageArrivee: 1100,
            gasoilLitres: 12.5, remarque: "  Livraison effectuée  "
        };
        const enregistrer = (corps, token = tokenChauffeur) => appeler(detail + "/releve", {
            token, methode: "PUT", donnees: corps
        });
        const changerStatut = (statut) => appeler(detail + "/statut", {
            token: tokenChauffeur, methode: "PATCH", donnees: { statut }
        });
        const verifierTotaux = async (distance) => {
            const camion = await Camion.findById(premier.camion);
            const remorque = await Remorque.findById(premier.remorque);
            assert.equal(camion.kilometrageTotal, distance);
            assert.equal(remorque.kilometrageTotal, distance);
        };

        assert.equal((await enregistrer(valeurs, "")).status, 401);
        assert.equal((await enregistrer(valeurs, tokenAutre)).status, 403);
        assert.equal((await enregistrer(valeurs, tokenAdmin)).status, 403);
        assert.equal((await enregistrer(valeurs)).status, 409);
        assert.equal((await changerStatut("en_cours")).status, 200);

        for (const [champ, valeur] of [
            ["kilometrageDepart", ""],
            ["kilometrageArrivee", 1000],
            ["kilometrageArrivee", 999],
            ["gasoilLitres", -1],
            ["gasoilLitres", null]
        ]) {
            const refus = await enregistrer({ ...valeurs, [champ]: valeur });
            assert.equal(refus.status, 400);
            assert.ok(refus.corps.erreurs[champ]);
        }
        await verifierTotaux(0);

        const confirmations = await Promise.all([enregistrer(valeurs), enregistrer(valeurs)]);
        for (const confirmation of confirmations) {
            assert.equal(confirmation.status, 200, confirmation.corps.message);
            assert.equal(confirmation.corps.statut, "en_cours");
            assert.deepEqual(confirmation.corps.releve, {
                ...valeurs, remarque: "Livraison effectuée", distanceKm: 100, consommationL100Km: 12.5
            });
        }
        await verifierTotaux(100);

        const corrige = await enregistrer({ ...valeurs, kilometrageArrivee: 1050, gasoilLitres: 0 });
        assert.equal(corrige.status, 200, corrige.corps.message);
        assert.equal(corrige.corps.releve.consommationL100Km, 0);
        await verifierTotaux(50);
        assert.equal((await changerStatut("termine")).status, 200);
        assert.equal((await enregistrer(valeurs)).status, 409);
        const relu = await appeler(detail, { token: tokenChauffeur });
        assert.equal(relu.corps.statut, "termine");
        assert.deepEqual(relu.corps.releve, corrige.corps.releve);
        assert.equal((await appeler(detail, { token: tokenAutre })).status, 403);
        await verifierTotaux(50);
    });

    await t.test("L’assignation et le relevé échouent proprement sur MongoDB standalone", {
        skip: !TEST_MONGO_STANDALONE_URI
    }, async () => {
        await mongoose.connection.dropDatabase();
        await mongoose.disconnect();
        await mongoose.connect(TEST_MONGO_STANDALONE_URI, { dbName: nomBase, serverSelectionTimeoutMS: 5000 });
        const donneesStandalone = await preparerDonnees();
        const token = await connecter(donneesStandalone.admin);
        const reponse = await appeler("/trajets", {
            token, methode: "POST", donnees: donneesTrajet(donneesStandalone.groupes[0].ressources)
        });
        assert.equal(reponse.status, 503);
        assert.match(reponse.corps.message, /replica set/);
        assert.equal(await Trajet.countDocuments(), 0);

        const conducteur = donneesStandalone.groupes[0];
        const trajet = await Trajet.create({ ...donneesTrajet(conducteur.ressources), statut: "en_cours" });
        const tokenConducteur = await connecter(conducteur.compte);
        const releve = await appeler(`/trajets/${trajet.id}/releve`, {
            token: tokenConducteur, methode: "PUT", donnees: {
                kilometrageDepart: 1000, kilometrageArrivee: 1100, gasoilLitres: 20
            }
        });
        assert.equal(releve.status, 503);
        assert.match(releve.corps.message, /replica set/);
        assert.equal((await Trajet.findById(trajet.id)).releve, undefined);
        assert.equal((await Camion.findById(conducteur.ressources.camion)).kilometrageTotal, 0);
    });
});
