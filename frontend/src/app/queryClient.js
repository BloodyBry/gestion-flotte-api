import { QueryCache, QueryClient } from "@tanstack/react-query";

export function createAppQueryClient() {
    return new QueryClient({
        queryCache: new QueryCache({
            onError(error, query) {
                if (error.status === 401) query.meta?.onSessionExpire?.();
            }
        }),
        defaultOptions: {
            queries: {
                staleTime: 30_000,
                retryOnMount: false,
                refetchOnMount: (query) => query.state.status !== "error",
                refetchOnReconnect: false,
                refetchOnWindowFocus: false,
                retry(tentatives, erreur) {
                    const transitoire = erreur.status ? erreur.status >= 500 : erreur.name !== "AbortError";
                    const delai = (erreur.repriseApres ?? 0) - Date.now();
                    return tentatives < 1 && transitoire && delai <= 30_000;
                },
                retryDelay(_, erreur) {
                    return erreur.repriseApres ? Math.max(0, erreur.repriseApres - Date.now()) : 1000;
                }
            },
            mutations: { retry: false }
        }
    });
}
