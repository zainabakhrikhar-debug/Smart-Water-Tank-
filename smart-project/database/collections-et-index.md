# Collections et index

Base : `smart_water_tank`

| Collection | Contenu | Index | Utilité de l'index |
|---|---|---|---|
| `users` | comptes, rôle, préférences | `username` unique | connexion, pas de doublon |
| `devices` | cartes ESP32 | `deviceId` unique | retrouver la carte à chaque mesure |
| `tanks` | réservoirs, seuils, dernier état, utilisateurs autorisés | `device + code` unique ; `users` | mise à jour à chaque mesure ; réservoirs d'un USER |
| `measures` | mesures (Time Series) | `meta.tank + time` | courbe d'un réservoir sur une période |
| `cycles` | cycles de la pompe | `tank + start` | cycles récents d'un réservoir |
| `alerts` | alertes bas, haut, hors ligne | `tank + createdAt` ; `device + createdAt` | dernières alertes |
| `commands` | commandes envoyées | `user + createdAt` ; `tank + status + createdAt` | mes commandes ; commandes à confirmer |
| `auditlogs` | actions sensibles et refus | `action + createdAt` ; `createdAt` (TTL) | filtre par action ; suppression automatique |

## Rétention
- `measures` : 30 jours (`expireAfterSeconds` de la collection Time Series)
- `auditlogs` : 180 jours (index TTL)
