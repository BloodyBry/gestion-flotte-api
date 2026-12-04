import { useId, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useNavigate } from "react-router-dom";
import { creerTrajet } from "../api";
import { clesTrajets, optionsDisponibilites } from "../features/trajets/trajetQueries.js";
import { messageErreurTrajet, useAttenteRequete } from "../features/trajets/erreursTrajets.js";

function ChoixRessource({ label, choix, options, onChange, disabled }) {
    const id = useId();
    const choixDisponible = options.some((option) => option.id === choix?.id);

    return (
        <p>
            <label htmlFor={id}>{label}</label>
            <select
                id={id}
                required
                disabled={disabled}
                value={choix?.id || ""}
                onChange={(event) => onChange(
                    options.find((option) => option.id === event.target.value)
                )}
            >
                <option value="">
                    {disabled || options.length ? "Choisir" : "Aucune ressource disponible"}
                </option>
                {choix && !choixDisponible && (
                    <option value={choix.id} disabled>
                        {choix.nom}{disabled ? "" : " (indisponible)"}
                    </option>
                )}
                {options.map((option) => (
                    <option key={option.id} value={option.id}>{option.nom}</option>
                ))}
            </select>
        </p>
    );
}

export default function CreerTrajetPage({ session, onSessionExpire, estSessionActive }) {
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const [lieuDepart, setLieuDepart] = useState("");
    const [lieuArrivee, setLieuArrivee] = useState("");
    const [dateDepart, setDateDepart] = useState("");
    const [dateArriveePrevue, setDateArriveePrevue] = useState("");
    const [chauffeur, setChauffeur] = useState(null);
    const [camion, setCamion] = useState(null);
    const [remorque, setRemorque] = useState(null);
    const debut = new Date(dateDepart).getTime();
    const fin = new Date(dateArriveePrevue).getTime();
    const periodeValide = fin > debut;
    const periode = periodeValide ? {
        dateDepart: new Date(debut).toISOString(),
        dateArriveePrevue: new Date(fin).toISOString()
    } : null;
    const scope = session?.scope;
    const lecture = useQuery(optionsDisponibilites(session, periode, onSessionExpire));
    const listeDisponibilites = clesTrajets.disponibilites(scope);
    const creation = useMutation({
        mutationKey: clesTrajets.mutation(scope, "creation"),
        mutationFn: (donnees) => creerTrajet(session.accessToken, donnees),
        onSuccess() {
            if (!estSessionActive(scope)) return;
            void queryClient.invalidateQueries({ queryKey: clesTrajets.liste(scope) });
            void queryClient.invalidateQueries({ queryKey: listeDisponibilites, refetchType: "none" });
        },
        onError(error) {
            if (!estSessionActive(scope)) return;
            if (error.status === 401) onSessionExpire();
            if (error.status === 409) {
                void queryClient.invalidateQueries({ queryKey: listeDisponibilites });
            }
        }
    });
    const disponibilites = lecture.isError ? undefined : lecture.data;
    const attenteLecture = useAttenteRequete(lecture.error);
    const attenteCreation = useAttenteRequete(creation.error);
    const envoi = creation.isPending;
    const choixDesactives = envoi || lecture.isFetching || !disponibilites;

    const chauffeurs = (disponibilites?.chauffeurs ?? []).map((element) => ({
        id: element._id,
        nom: `${element.nom} (${element.numeroPermis})`
    }));
    const camions = (disponibilites?.camions ?? []).map((element) => ({
        id: element._id,
        nom: `${element.immatriculation} — ${element.marque}`
    }));
    const remorques = (disponibilites?.remorques ?? []).map((element) => ({
        id: element._id,
        nom: `${element.immatriculation} — ${element.type}`
    }));

    const peutSoumettre = periodeValide && !choixDesactives && !attenteCreation
        && chauffeurs.some((element) => element.id === chauffeur?.id)
        && camions.some((element) => element.id === camion?.id)
        && remorques.some((element) => element.id === remorque?.id);

    function soumettre(event) {
        event.preventDefault();
        if (!peutSoumettre) return;

        creation.mutate({
            lieuDepart,
            lieuArrivee,
            ...periode,
            chauffeur: chauffeur.id,
            camion: camion.id,
            remorque: remorque.id
        }, {
            onSuccess(trajet) {
                if (estSessionActive(scope)) {
                    navigate(`/admin/trajets/${trajet._id}`, { replace: true });
                }
            }
        });
    }

    return (
        <section>
            <h2>Créer et affecter un trajet</h2>
            <p><Link to="/admin/trajets">Retour aux trajets</Link></p>

            <form onSubmit={soumettre}>
                <p>
                    <label>
                        Lieu de départ
                        <input required value={lieuDepart} disabled={envoi}
                            onChange={(event) => setLieuDepart(event.target.value)} />
                    </label>
                </p>
                <p>
                    <label>
                        Lieu d’arrivée
                        <input required value={lieuArrivee} disabled={envoi}
                            onChange={(event) => setLieuArrivee(event.target.value)} />
                    </label>
                </p>
                <p>
                    <label>
                        Date de départ
                        <input type="datetime-local" required value={dateDepart} disabled={envoi}
                            onChange={(event) => setDateDepart(event.target.value)} />
                    </label>
                </p>
                <p>
                    <label>
                        Date d’arrivée prévue
                        <input type="datetime-local" required value={dateArriveePrevue} disabled={envoi}
                            onChange={(event) => setDateArriveePrevue(event.target.value)} />
                    </label>
                </p>

                {dateDepart && dateArriveePrevue && !periodeValide && (
                    <p role="alert">L’arrivée prévue doit être après le départ.</p>
                )}
                {lecture.isFetching && <p role="status">Recherche des ressources disponibles…</p>}
                {lecture.error && (
                    <>
                        <p role="alert">{messageErreurTrajet(lecture.error, attenteLecture)}</p>
                        <button type="button" disabled={lecture.isFetching || attenteLecture}
                            onClick={() => lecture.refetch()}>Réessayer</button>
                    </>
                )}
                {disponibilites && !chauffeurs.length && (
                    <p role="status">
                        Aucun chauffeur disponible sur cette période. Vérifie les fiches des comptes
                        actifs dans <Link to="/admin/utilisateurs">Utilisateurs</Link>.
                    </p>
                )}
                {disponibilites && !camions.length && (
                    <p role="status">Aucun camion disponible sur cette période.</p>
                )}
                {disponibilites && !remorques.length && (
                    <p role="status">Aucune remorque disponible sur cette période.</p>
                )}

                <ChoixRessource label="Chauffeur" choix={chauffeur} options={chauffeurs}
                    onChange={setChauffeur} disabled={choixDesactives} />
                <ChoixRessource label="Camion" choix={camion} options={camions}
                    onChange={setCamion} disabled={choixDesactives} />
                <ChoixRessource label="Remorque" choix={remorque} options={remorques}
                    onChange={setRemorque} disabled={choixDesactives} />

                {creation.error && <p role="alert">{messageErreurTrajet(creation.error, attenteCreation)}</p>}
                <button type="submit" disabled={!peutSoumettre}>
                    {envoi ? "Création en cours…" : "Créer et affecter le trajet"}
                </button>
            </form>
        </section>
    );
}
