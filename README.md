# FleetTrackPRO — Extension React

FleetTrackPRO réunit une API Express avec MongoDB et Redis, et une interface React avec Vite et React Router v6. L’Admin gère les comptes chauffeurs, les camions, les remorques et les affectations de trajets. Le Chauffeur consulte ses propres trajets et en fait progresser le statut.

Le cahier des charges de cette extension est dans [docs/extension-brief-react.pdf](docs/extension-brief-react.pdf).

## Démarrer en local

Depuis la racine du projet, installer les dépendances avec `npm ci`, puis celles du frontend avec `npm --prefix frontend ci`. Copier `.env.example` vers `.env` pour une première installation. Renseigner `MONGO_URI`, `REDIS_URL`, `ADMIN_PASSWORD` et les deux secrets JWT distincts. Générer chacun des secrets avec la commande suivante.

```bash
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

| Variable | Exemple ou rôle |
| --- | --- |
| `PORT` | `3000` |
| `MONGO_URI` | `mongodb://127.0.0.1:27017/gestion_flotte?replicaSet=fleettrack&directConnection=true` |
| `REDIS_URL` | `redis://127.0.0.1:6379` |
| `JWT_SECRET`, `JWT_REFRESH_SECRET` | Deux secrets distincts d’au moins 64 caractères |
| `JWT_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN` | `15m` et `7d` |
| `ADMIN_NOM`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Premier compte Admin, utilisé par `npm run init:admin` |
| `API_V1_SUNSET` | Date ISO renseignée dans `.env.example` |

Démarrer Redis 7 ou utiliser un service Redis compatible RESP3 déjà disponible. Pour une première installation Docker locale, on peut lancer le conteneur ci-dessous, puis le redémarrer les fois suivantes avec `docker start fleettrack-redis`.

```powershell
docker run --name fleettrack-redis -p 127.0.0.1:6379:6379 -d redis:7.4-alpine
```

### MongoDB et les affectations concurrentes

La création utilise une transaction MongoDB. Elle écrit sur les trois ressources affectées avant de vérifier les réservations, puis enregistre le trajet dans la même transaction. Si deux requêtes touchent la même ressource, MongoDB relance la transaction en conflit. Cette seconde lecture voit le trajet validé et l’API renvoie un `409` si les périodes se chevauchent. Sur MongoDB standalone, les lectures restent disponibles et la création renvoie un `503` explicite. [Documentation MongoDB sur les conflits d’écriture](https://www.mongodb.com/docs/manual/core/transactions-production-consideration/)

Pour une **nouvelle base** avec Docker Desktop, utiliser un volume distinct et initialiser un replica set local. Exécuter `rs.initiate` une seule fois après le démarrage du conteneur.

```powershell
docker run --name fleettrack-mongo-rs -p 127.0.0.1:27017:27017 -v fleettrack-rs-data:/data/db -d mongo:8.0 --replSet fleettrack --bind_ip_all
docker exec fleettrack-mongo-rs mongosh --quiet --eval "rs.initiate({_id:'fleettrack',members:[{_id:0,host:'localhost:27017'}]})"
docker exec fleettrack-mongo-rs mongosh --quiet --eval 'db.hello().isWritablePrimary'
```

Attendre que la dernière commande renvoie `true`, puis utiliser l’exemple de `MONGO_URI` ci-dessus.

Pour une **base Docker standalone existante**, démarrer le nouveau conteneur avec le port hôte `27018` en remplaçant `127.0.0.1:27017:27017` par `127.0.0.1:27018:27017` dans la commande. Le port interne du membre reste `27017`. Suivre la même initialisation du replica set. Le conteneur `gestion-flotte-mongo` des anciennes instructions est pris comme exemple ci-dessous. Vérifier son nom et le nom de la base avant la copie. Mettre les écritures de l’API en pause pendant le transfert.

```powershell
$archive = Join-Path $env:TEMP 'gestion-flotte.archive'
docker exec gestion-flotte-mongo mongodump --db=gestion_flotte --archive=/tmp/gestion-flotte.archive
docker cp "gestion-flotte-mongo:/tmp/gestion-flotte.archive" "$archive"
docker cp "$archive" "fleettrack-mongo-rs:/tmp/gestion-flotte.archive"
docker exec fleettrack-mongo-rs mongorestore --archive=/tmp/gestion-flotte.archive --nsInclude='gestion_flotte.*'
```

Vérifier dans le nouveau conteneur que les collections et documents attendus sont présents. Pointer ensuite `MONGO_URI` sur le port hôte `27018`, avec `replicaSet=fleettrack&directConnection=true`. Le conteneur et le volume d’origine restent disponibles pour revenir à l’ancienne URI. L’archive contient les données de la flotte et doit rester hors du dépôt.

### API et interface

Créer `frontend/.env` avec `VITE_API_URL=http://localhost:3000/api/v2`. Initialiser le compte Admin pour une première installation, puis lancer l’API et Vite dans deux terminaux.

```powershell
npm run init:admin
npm run dev
```

```powershell
npm --prefix frontend run dev
```

Ouvrir `http://localhost:5173`. L’API autorise cette origine en développement. En production, servir le build Vite avec un renvoi vers `index.html` pour les chemins de l’interface comme `/admin/trajets/:id`. Si l’interface et l’API utilisent des origines distinctes, autoriser l’origine du frontend dans la configuration CORS de `src/app.js`.

## Navigation

| Espace | URL |
| --- | --- |
| Connexion | `/login` |
| Admin | `/admin`, `/admin/utilisateurs`, `/admin/camions` |
| Remorques | `/admin/remorques`, `/admin/remorques/nouveau`, `/admin/remorques/:id` |
| Trajets Admin | `/admin/trajets`, `/admin/trajets/nouveau`, `/admin/trajets/:id` |
| Chauffeur | `/chauffeur`, `/chauffeur/trajets`, `/chauffeur/trajets/:id` |

La session reste en mémoire. Après rechargement, la connexion reprend l’URL demandée si le rôle y a accès. Un rôle connecté qui tente d’ouvrir l’autre espace aboutit sur `/403`. Une URL inconnue affiche la page 404. Les lectures de listes et de détails utilisent `useEffect` avec nettoyage au changement de page ou d’identifiant.

## Contrat API

Les chemins de la table sont relatifs à `/api/v2`. Les routes protégées attendent `Authorization: Bearer <accessToken>`. `POST /auth/login` reçoit `email` et `motDePasse`, puis renvoie `accessToken`, `refreshToken` et `utilisateur` avec son identité et son rôle. L’interface utilise `POST /auth/logout` avec le refresh token et redemande une connexion après un `401`. L’API expose également `POST /auth/refresh`.

| Méthode et chemin | Accès et contrat |
| --- | --- |
| `GET /remorques` et `GET /remorques/:id` | Admin. Identifiant MongoDB `_id`, immatriculation, type, kilométrage total, statut `disponible` ou `maintenance` et archivage. |
| `POST /remorques` | Admin. `immatriculation`, `type`, `kilometrageTotal`. Renvoie la remorque avec `201`. |
| `PATCH /remorques/:id` | Admin. `immatriculation` et/ou `type`. Renvoie la fiche mise à jour avec `200`. |
| `PATCH /remorques/:id/archivage` | Admin. `{ "archive": true }` ou `false`. Renvoie la fiche avec `200`. |
| `GET /trajets/disponibilites` | Admin. Paramètres `dateDepart` et `dateArriveePrevue` en ISO 8601, à encoder dans l’URL. Renvoie `chauffeurs`, `camions` et `remorques` disponibles sur cette période. |
| `POST /trajets` | Admin. `lieuDepart`, `lieuArrivee`, `dateDepart`, `dateArriveePrevue`, `chauffeur`, `camion`, `remorque`. Les trois références sont des `_id` MongoDB. La création et l’affectation sont confirmées ensemble par `201`. |
| `GET /trajets` et `GET /trajets/:id` | Admin ou Chauffeur. Le serveur limite les lectures du Chauffeur à la fiche liée au compte connecté. |
| `PATCH /trajets/:id/statut` | Chauffeur affecté. Envoyer `{ "statut": "en_cours" }` pour démarrer, puis `{ "statut": "termine" }` pour terminer. Renvoie le détail mis à jour avec `200`. |

Le chauffeur doit avoir une fiche professionnelle associée à un compte actif. Dans **Utilisateurs**, sélectionner le compte et utiliser **Créer la fiche chauffeur** pour renseigner le permis et le téléphone. Cette action utilise `POST /chauffeurs` avec `utilisateur` (identifiant du compte), `numeroPermis` et `telephone`. Les dates du formulaire sont saisies à l’heure locale et envoyées en UTC.

L’arrivée prévue doit suivre le départ. Deux trajets peuvent se suivre à la même heure de fin et de départ. Un trajet terminé conserve sa période dans l’historique des affectations. La liste de disponibilités sert au formulaire, et la création revérifie les règles dans la transaction. Les modifications confirmées par le serveur sont affichées à partir de sa réponse ou d’une nouvelle lecture.

Les erreurs de l’API sont des objets JSON `{ "message": "…" }`. L’API ne fournit pas d’en-tête `x-request-id`.

| Code | Effet dans le parcours |
| --- | --- |
| `400` | Données, identifiant ou période invalides. |
| `401` | Session absente, expirée ou invalide. L’interface revient à la connexion. |
| `403` | Rôle non autorisé, compte suspendu ou trajet appartenant à un autre chauffeur. |
| `404` | Ressource introuvable. |
| `409` | Ressource indisponible ou transition refusée. Le formulaire garde ses valeurs et recharge les choix après un conflit d’affectation. La fiche garde son statut affiché après une transition refusée. |
| `503` | Création indisponible sur MongoDB standalone. |

Une panne réseau affiche une erreur lisible. Une liste peut être actualisée et le formulaire peut être resoumis dès que le serveur est joignable.

## Vérifications

```powershell
npm --prefix frontend run lint
npm --prefix frontend run build
$env:TEST_MONGO_URI = 'mongodb://127.0.0.1:27173/?replicaSet=fleettrackTest&directConnection=true'
$env:TEST_REDIS_URL = 'redis://127.0.0.1:16380'
# Facultatif, pour vérifier le 503 sur une instance standalone dédiée.
$env:TEST_MONGO_STANDALONE_URI = 'mongodb://127.0.0.1:27174/'
npm test
```

`npm test` démarre l’application Express sur un port éphémère et utilise les services de recette désignés par les variables `TEST_*`. Il crée puis supprime une base au nom aléatoire. Utiliser une instance Redis dédiée à la recette, car l’application y écrit les compteurs de limitation de requêtes.

### Recette exécutée

L’API a été vérifiée avec MongoDB 8.0.16 (replica set, puis standalone pour le cas `503`) et Redis 7.4.0 sur des instances isolées. Le parcours React a été vérifié dans Edge avec cette API réelle.

| Rôle et écran | Action | Résultat observé |
| --- | --- | --- |
| Admin, `/admin/trajets/:id` | Ouvrir l’URL, recharger, se reconnecter. Revenir à la liste, puis utiliser retour et avance. | URL et layout cohérents, détail relu par l’API avec `200`. |
| Admin, `/admin/camions` et `/admin/utilisateurs` | Utiliser les liens du menu. | Listes chargées dans le layout Admin. |
| Admin, `/admin/utilisateurs` | Sélectionner un compte actif sans fiche et enregistrer son permis et son téléphone. | Fiche créée avec `201`. Le chauffeur devient sélectionnable sur une période libre. |
| Admin, `/admin/remorques/nouveau` et `/admin/remorques/:id` | Créer, modifier, puis confirmer l’archivage d’une remorque. | Création `201`, modification et archivage `200`, état mis à jour. |
| Admin, `/admin/trajets/nouveau` | Naviguer au clavier dans des fenêtres de 320 et 375 px. Créer un conflit entre la lecture des disponibilités et l’envoi du formulaire. | Champ accessible au clavier, aucun débordement horizontal, `409` expliqué et sept valeurs conservées. Une autre sélection aboutit à un `201` et ouvre la fiche. |
| Admin, appels directs `POST /trajets` | Envoyer deux requêtes simultanées avec le même chauffeur, le même camion ou la même remorque, un cas à la fois. | Un `201`, un `409` et un seul document ajouté par paire. Sans ressource commune, deux `201`. |
| Chauffeur, `/chauffeur/trajets` et `/chauffeur/trajets/:id` | Consulter la liste, appeler un trajet étranger et une route Admin directement. | Liste restreinte (`200`). Le détail étranger, sa mutation et les appels Admin sont refusés (`403`). |
| Chauffeur, `/chauffeur/trajets/:id` | Avancer le statut, soumettre une transition devenue invalide et laisser expirer le JWT. | Transitions valides confirmées par `200`. En cas de `409`, le statut visible est conservé jusqu’à l’actualisation. Le `401` ramène à la connexion. |
| Admin, détail absent et URL inconnue | Ouvrir un identifiant inexistant, puis un chemin non défini. | `404` API « Trajet introuvable » et page 404 React. |

