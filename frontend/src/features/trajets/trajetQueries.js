import { obtenirTrajet, listerTrajets, listerDisponibilites } from "../../api.js";
import { clePrivee } from "../../app/privateQueries.js";

function cleTrajets(scope) {
    return [...clePrivee(scope), "trajets"];
}

export const clesTrajets = {
    liste: (scope) => [...cleTrajets(scope), "liste"],
    detail: (scope, id) => [...cleTrajets(scope), "detail", id],
    disponibilites: (scope) => [...cleTrajets(scope), "disponibilites"],
    mutation: (scope, action) => [...cleTrajets(scope), "mutation", action]
};

export function optionsListeTrajets(session, onSessionExpire) {
    return {
        queryKey: clesTrajets.liste(session?.scope),
        queryFn: ({ signal }) => listerTrajets(session.accessToken, signal),
        enabled: Boolean(session?.scope && session.accessToken),
        meta: { onSessionExpire }
    };
}

export function optionsDetailTrajet(session, id, onSessionExpire) {
    return {
        queryKey: clesTrajets.detail(session?.scope, id),
        queryFn: ({ signal }) => obtenirTrajet(session.accessToken, id, signal),
        enabled: Boolean(session?.scope && session.accessToken && id),
        meta: { onSessionExpire }
    };
}

export function optionsDisponibilites(session, periode, onSessionExpire) {
    return {
        queryKey: [...clesTrajets.disponibilites(session?.scope), periode],
        queryFn: ({ signal }) => listerDisponibilites(session.accessToken, periode, signal),
        enabled: Boolean(session?.scope && session.accessToken && periode),
        meta: { onSessionExpire }
    };
}
