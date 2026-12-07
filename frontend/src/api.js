const API_URL = import.meta.env.VITE_API_URL;

export async function seConnecter(email, motDePasse) {
    const reponse = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, motDePasse })
    });

    const resultat = await reponse.json();

    if (!reponse.ok) {
        throw new Error(resultat.message || "La connexion a échoué.");
    }

    return resultat;
}

export async function seDeconnecter(refreshToken) {
    const reponse = await fetch(`${API_URL}/auth/logout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken })
    });

    if (!reponse.ok) {
        throw new Error("La déconnexion sur le serveur a échoué.");
    }
}

export async function listerUtilisateurs(accessToken) {
    const reponse = await fetch(`${API_URL}/utilisateurs`, {
        headers: {
            Authorization: `Bearer ${accessToken}`
        }
    });

    const resultat = await reponse.json().catch(() => null);

    if (!reponse.ok) {
        const erreur = new Error(
            reponse.status === 403
                ? "Accès refusé."
                : resultat?.message || "Impossible de charger les utilisateurs."
        );

        erreur.status = reponse.status;
        throw erreur;
    }

    return resultat;
}

export async function creerUtilisateur(accessToken, donnees) {
    const reponse = await fetch(`${API_URL}/utilisateurs`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify(donnees)
    });

    if (!reponse.ok) {
        const resultat = await reponse.json().catch(() => null);
        const erreur = new Error(
            resultat?.message || "Impossible de créer le compte."
        );
        erreur.status = reponse.status;
        throw erreur;
    }
}

export async function modifierStatutUtilisateur(accessToken, id, actif) {
    const reponse = await fetch(`${API_URL}/utilisateurs/${id}/statut`, {
        method: "PATCH",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({ actif })
    });

    const resultat = await reponse.json().catch(() => null);

    if (!reponse.ok) {
        const erreur = new Error(
            resultat?.message || "Impossible de modifier l’état du compte."
        );

        erreur.status = reponse.status;
        throw erreur;
    }

    return resultat;
}

export async function modifierUtilisateur(accessToken, id, donnees) {
    const reponse = await fetch(`${API_URL}/utilisateurs/${id}`, {
        method: "PATCH",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify(donnees)
    });

    const resultat = await reponse.json().catch(() => null);

    if (!reponse.ok) {
        const erreur = new Error(
            resultat?.message || "Impossible de modifier le compte."
        );

        erreur.status = reponse.status;
        throw erreur;
    }

    return resultat;
}

async function requeteFicheChauffeur(accessToken, donnees) {
    const reponse = await fetch(`${API_URL}/chauffeurs`, {
        method: donnees ? "POST" : "GET",
        headers: {
            Authorization: `Bearer ${accessToken}`,
            ...(donnees && { "Content-Type": "application/json" })
        },
        body: donnees && JSON.stringify(donnees)
    });
    const resultat = await reponse.json().catch(() => null);
    if (!reponse.ok) {
        const erreur = new Error(resultat?.message || "Impossible de traiter la fiche chauffeur.");
        erreur.status = reponse.status;
        throw erreur;
    }
    return resultat;
}

export function listerFichesChauffeurs(accessToken) {
    return requeteFicheChauffeur(accessToken);
}

export function creerFicheChauffeur(accessToken, donnees) {
    return requeteFicheChauffeur(accessToken, donnees);
}

export async function listerCamions(accessToken) {
    const reponse = await fetch(`${API_URL}/camions`, {
        headers: {
            Authorization: `Bearer ${accessToken}`
        }
    });

    const resultat = await reponse.json().catch(() => null);

    if (!reponse.ok) {
        const erreur = new Error(
            resultat?.message || "Impossible de charger les camions."
        );

        erreur.status = reponse.status;
        throw erreur;
    }

    return resultat;
}

export async function creerCamion(accessToken, donnees) {
    const reponse = await fetch(`${API_URL}/camions`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify(donnees)
    });

    const resultat = await reponse.json().catch(() => null);

    if (!reponse.ok) {
        const erreur = new Error(
            resultat?.message || "Impossible de créer le camion."
        );

        erreur.status = reponse.status;
        throw erreur;
    }

    return resultat;
}

export async function modifierCamion(accessToken, id, donnees) {
    const reponse = await fetch(`${API_URL}/camions/${id}`, {
        method: "PATCH",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify(donnees)
    });

    const resultat = await reponse.json().catch(() => null);

    if (!reponse.ok) {
        const erreur = new Error(
            resultat?.message || "Impossible de modifier le camion."
        );

        erreur.status = reponse.status;
        throw erreur;
    }

    return resultat;
}

export async function modifierArchivageCamion(accessToken, id, archive) {
    const reponse = await fetch(`${API_URL}/camions/${id}/archivage`, {
        method: "PATCH",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify({ archive })
    });

    const resultat = await reponse.json().catch(() => null);

    if (!reponse.ok) {
        const erreur = new Error(
            resultat?.message || "Impossible de modifier l’archivage."
        );

        erreur.status = reponse.status;
        throw erreur;
    }

    return resultat;
}

async function lireReponseRemorque(reponse) {
    const resultat = await reponse.json().catch(() => null);

    if (!reponse.ok) {
        const erreur = new Error(
            resultat?.message || "Impossible de traiter la remorque."
        );

        erreur.status = reponse.status;
        throw erreur;
    }

    return resultat;
}

export async function listerRemorques(accessToken) {
    const reponse = await fetch(`${API_URL}/remorques`, {
        headers: {
            Authorization: `Bearer ${accessToken}`
        }
    });

    return lireReponseRemorque(reponse);
}

export async function obtenirRemorque(accessToken, id) {
    const reponse = await fetch(
        `${API_URL}/remorques/${encodeURIComponent(id)}`,
        {
            headers: {
                Authorization: `Bearer ${accessToken}`
            }
        }
    );

    return lireReponseRemorque(reponse);
}

export async function creerRemorque(accessToken, donnees) {
    const reponse = await fetch(`${API_URL}/remorques`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`
        },
        body: JSON.stringify(donnees)
    });

    return lireReponseRemorque(reponse);
}

export async function modifierRemorque(accessToken, id, donnees) {
    const reponse = await fetch(
        `${API_URL}/remorques/${encodeURIComponent(id)}`,
        {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${accessToken}`
            },
            body: JSON.stringify(donnees)
        }
    );

    return lireReponseRemorque(reponse);
}

export async function modifierArchivageRemorque(accessToken, id, archive) {
    const reponse = await fetch(
        `${API_URL}/remorques/${encodeURIComponent(id)}/archivage`,
        {
            method: "PATCH",
            headers: {
                "Content-Type": "application/json",
                Authorization: `Bearer ${accessToken}`
            },
            body: JSON.stringify({ archive })
        }
    );

    return lireReponseRemorque(reponse);
}

function lireRetryAfter(entete) {
    if (!entete) return undefined;

    const reprise = /^\d+$/.test(entete)
        ? Date.now() + Number(entete) * 1000
        : Date.parse(entete);
    return Number.isFinite(new Date(reprise).getTime()) ? reprise : undefined;
}

async function requeteTrajet(accessToken, chemin = "", options = {}) {
    let reponse;
    try {
        reponse = await fetch(`${API_URL}/trajets${chemin}`, {
            ...options,
            headers: {
                Authorization: `Bearer ${accessToken}`,
                ...(options.body && { "Content-Type": "application/json" })
            }
        });
    } catch (error) {
        if (error.name === "AbortError") throw error;
        throw new Error("Impossible de joindre le serveur. Réessayez.");
    }

    const resultat = await reponse.json().catch((error) => {
        if (error.name === "AbortError") throw error;
        return null;
    });

    if (!reponse.ok) {
        const erreur = new Error(
            resultat?.message || "Impossible de traiter la demande de trajet."
        );

        erreur.status = reponse.status;
        erreur.repriseApres = lireRetryAfter(reponse.headers.get("Retry-After"));
        erreur.champs = resultat?.errors ?? resultat?.erreurs;
        erreur.requestId = reponse.headers.get("X-Request-Id");
        throw erreur;
    }

    if (resultat === null) throw new Error("Réponse inattendue du serveur.");
    return resultat;
}

export function listerTrajets(accessToken, signal) {
    return requeteTrajet(accessToken, "", { signal });
}

export function obtenirTrajet(accessToken, id, signal) {
    return requeteTrajet(accessToken, `/${encodeURIComponent(id)}`, { signal });
}

export function listerDisponibilites(accessToken, periode, signal) {
    const query = new URLSearchParams(periode);
    return requeteTrajet(accessToken, `/disponibilites?${query}`, { signal });
}

export function creerTrajet(accessToken, donnees) {
    return requeteTrajet(accessToken, "", {
        method: "POST",
        body: JSON.stringify(donnees)
    });
}

export function modifierStatutTrajet(accessToken, id, statut) {
    return requeteTrajet(accessToken, `/${encodeURIComponent(id)}/statut`, {
        method: "PATCH",
        body: JSON.stringify({ statut })
    });
}

const champsReleveApi = {
    startKm: "kilometrageDepart",
    endKm: "kilometrageArrivee",
    fuelLitres: "gasoilLitres",
    note: "remarque"
};

export function lireValeursReleve(releve) {
    return Object.fromEntries(
        Object.entries(champsReleveApi).map(([champ, champApi]) => [
            champ, String(releve?.[champApi] ?? "")
        ])
    );
}

export async function enregistrerReleveTrajet(accessToken, id, valeurs) {
    const donnees = Object.fromEntries(
        Object.entries(champsReleveApi).map(([champ, champApi]) => [champApi, valeurs[champ]])
    );
    try {
        return await requeteTrajet(accessToken, `/${encodeURIComponent(id)}/releve`, {
            method: "PUT",
            body: JSON.stringify(donnees)
        });
    } catch (erreur) {
        erreur.champs = Object.fromEntries(
            Object.entries(champsReleveApi)
                .filter(([, champApi]) => typeof erreur.champs?.[champApi] === "string")
                .map(([champ, champApi]) => [champ, erreur.champs[champApi]])
        );
        throw erreur;
    }
}
