import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useSelector } from "react-redux";
import { Link, useParams } from "react-router-dom";
import { enregistrerReleveTrajet, modifierStatutTrajet } from "../api";
import {
    clesTrajets, optionsDetailTrajet, optionsListeTrajets
} from "../features/trajets/trajetQueries.js";
import {
    masquerTrajets, messageErreurTrajet, useAttenteRequete
} from "../features/trajets/erreursTrajets.js";
import { selectTableDensity } from "../features/ui/uiSlice.js";
import MissionReportForm from "../features/trajets/MissionReportForm.jsx";

const statuts = {
    a_faire: "À faire",
    en_cours: "En cours",
    termine: "Terminé"
};

const actionsStatut = {
    a_faire: { statut: "en_cours", texte: "Démarrer le trajet" },
    en_cours: { statut: "termine", texte: "Terminer le trajet" }
};

function formaterDate(date) {
    return new Date(date).toLocaleString("fr-FR");
}

function ReleveConfirme({ releve }) {
    return (
        <div>
            <h3>Relevé enregistré</h3>
            <p>Départ : {releve.kilometrageDepart} km</p>
            <p>Arrivée : {releve.kilometrageArrivee} km</p>
            <p>Gasoil : {releve.gasoilLitres} L</p>
            <p>Distance parcourue : {releve.distanceKm.toLocaleString("fr-FR")} km</p>
            <p>Consommation moyenne : {releve.consommationL100Km.toLocaleString("fr-FR")} L/100 km</p>
            {releve.remarque && <p>Remarque : {releve.remarque}</p>}
        </div>
    );
}

export function TrajetsPage({ session, onSessionExpire, basePath, peutCreer = false }) {
    const liste = useQuery(optionsListeTrajets(session, onSessionExpire));
    const density = useSelector(selectTableDensity);
    const attente = useAttenteRequete(liste.error);
    const trajets = masquerTrajets(liste.error) ? undefined : liste.data;

    return (
        <section>
            <h2>{peutCreer ? "Trajets" : "Mes trajets"}</h2>

            {peutCreer && (
                <p><Link to={`${basePath}/nouveau`}>Créer un trajet</Link></p>
            )}

            <button type="button" disabled={liste.isFetching || attente} onClick={() => liste.refetch()}>
                Actualiser les trajets
            </button>

            {liste.isLoading && <p role="status">Chargement des trajets…</p>}
            {liste.isRefetching && <p role="status">Actualisation des trajets…</p>}
            {liste.error && <p role="alert">{messageErreurTrajet(liste.error, attente)}</p>}

            {trajets?.length === 0 && <p>Aucun trajet à afficher.</p>}
            {trajets?.length > 0 && (
                <ul className={peutCreer && density === "compact" ? "trajets-compacts" : undefined}>
                    {trajets.map((trajet) => (
                        <li key={trajet._id}>
                            <Link to={`${basePath}/${trajet._id}`}>
                                {trajet.lieuDepart}{" → "}{trajet.lieuArrivee}
                            </Link>
                            {" — "}{statuts[trajet.statut] || trajet.statut}
                            <p>
                                Départ : {formaterDate(trajet.dateDepart)}<br />
                                Arrivée prévue : {formaterDate(trajet.dateArriveePrevue)}
                            </p>
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}

export function DetailTrajetPage(props) {
    const { id } = useParams();
    return <FicheTrajet key={id} id={id} {...props} />;
}

function FicheTrajet({ id, session, onSessionExpire, estSessionActive, basePath, peutChangerStatut = false }) {
    const queryClient = useQueryClient();
    const scope = session?.scope;
    const fiche = useQuery(optionsDetailTrajet(session, id, onSessionExpire));

    async function appliquerTrajetConfirme(trajetModifie) {
        if (!estSessionActive(scope)) return;
        const queryKey = clesTrajets.detail(scope, id);
        await queryClient.cancelQueries({ queryKey, exact: true });
        if (!estSessionActive(scope)) return;

        queryClient.setQueryData(queryKey, trajetModifie);
        void queryClient.invalidateQueries({ queryKey: clesTrajets.liste(scope) });
    }

    function traiterSessionExpiree(error) {
        if (error.status === 401 && estSessionActive(scope)) onSessionExpire();
    }

    const statut = useMutation({
        mutationKey: clesTrajets.mutation(scope, "statut"),
        mutationFn: (nouveauStatut) => modifierStatutTrajet(session.accessToken, id, nouveauStatut),
        onSuccess: appliquerTrajetConfirme,
        onError: traiterSessionExpiree
    });
    const releve = useMutation({
        mutationKey: clesTrajets.mutation(scope, "releve"),
        mutationFn: (valeurs) => enregistrerReleveTrajet(session.accessToken, id, valeurs),
        onSuccess: appliquerTrajetConfirme,
        onError: traiterSessionExpiree
    });
    const attenteLecture = useAttenteRequete(fiche.error);
    const attenteStatut = useAttenteRequete(statut.error);
    const attenteReleve = useAttenteRequete(releve.error);
    const masquerFiche = masquerTrajets(fiche.error)
        || [401, 403, 404].includes(statut.error?.status)
        || [401, 403, 404].includes(releve.error?.status);
    const trajet = masquerFiche ? undefined : fiche.data;
    const action = peutChangerStatut && actionsStatut[trajet?.statut];
    const occupe = fiche.isFetching || statut.isPending || releve.isPending
        || attenteLecture || attenteStatut || attenteReleve;
    const formulaireVisible = peutChangerStatut && trajet?.statut === "en_cours";
    const erreurReleve = releve.error && !Object.keys(releve.error.champs ?? {}).length
        ? messageErreurTrajet(releve.error, attenteReleve)
        : "";

    async function actualiserFiche() {
        const resultat = await fiche.refetch();
        if (resultat.isSuccess) {
            statut.reset();
            releve.reset();
        }
    }

    return (
        <section>
            <h2>Fiche du trajet</h2>
            <p><Link to={basePath}>Retour aux trajets</Link></p>

            <button type="button" disabled={occupe} onClick={actualiserFiche}>
                Actualiser la fiche
            </button>

            {fiche.isLoading && <p role="status">Chargement du trajet…</p>}
            {fiche.isRefetching && <p role="status">Actualisation du trajet…</p>}
            {fiche.error && <p role="alert">{messageErreurTrajet(fiche.error, attenteLecture)}</p>}
            {statut.error && <p role="alert">{messageErreurTrajet(statut.error, attenteStatut)}</p>}
            {!formulaireVisible && erreurReleve && <p role="alert">{erreurReleve}</p>}

            {trajet && (
                <div>
                    <h3>{trajet.lieuDepart}{" → "}{trajet.lieuArrivee}</h3>
                    <p>Statut : {statuts[trajet.statut] || trajet.statut}</p>
                    <p>Départ : {formaterDate(trajet.dateDepart)}</p>
                    <p>Arrivée prévue : {formaterDate(trajet.dateArriveePrevue)}</p>
                    <p>Camion : {trajet.camion?.immatriculation || "Non disponible"}</p>
                    <p>Remorque : {trajet.remorque?.immatriculation || "Non disponible"}</p>
                    <p>Chauffeur : {trajet.chauffeur?.utilisateur?.nom || "Non disponible"}</p>

                    {action && (
                        <button type="button" onClick={() => statut.mutate(action.statut)} disabled={occupe}>
                            {statut.isPending ? "Mise à jour…" : action.texte}
                        </button>
                    )}
                    {peutChangerStatut && trajet.releve && <ReleveConfirme releve={trajet.releve} />}
                    {peutChangerStatut && trajet.statut === "a_faire" && (
                        <p>Démarre le trajet pour saisir le relevé.</p>
                    )}
                    {peutChangerStatut && trajet.statut === "termine" && !trajet.releve && (
                        <p>Aucun relevé enregistré.</p>
                    )}
                </div>
            )}
            {peutChangerStatut && fiche.data && (
                <MissionReportForm
                    key={fiche.data._id}
                    releve={fiche.data.releve}
                    visible={formulaireVisible}
                    estSessionActive={() => estSessionActive(scope)}
                    enregistrer={releve.mutate}
                    isPending={releve.isPending}
                    indisponible={occupe}
                    erreur={erreurReleve}
                />
            )}
        </section>
    );
}
