# Analyse de la persistance

## Imbriquer ou référencer ?
- **Imbriqué** dans `tanks` : les seuils et le dernier état. Ils sont petits, toujours lus avec le réservoir, et n'existent pas sans lui. Le tableau de bord se lit donc sans jointure.
- **Imbriqué** dans `users` : les préférences, pour la même raison.
- **Référencé** : l'ESP32 et les utilisateurs autorisés, car ils existent seuls et servent à plusieurs réservoirs.
- **Référencé** : mesures, cycles, alertes et commandes. Leur nombre augmente sans arrêt, et un document MongoDB est limité à 16 Mo.
- `username` est copié dans les commandes et le journal : le nom reste lisible après la suppression du compte.

## Pourquoi une collection Time Series ?
Deux réservoirs envoient une mesure par seconde, soit environ 172 800 mesures par jour. Une collection Time Series regroupe et compresse les mesures d'un même réservoir. Le champ `meta` (réservoir, carte, source) change rarement, et `time` donne l'ordre.
Limite : une mesure ne se modifie pas facilement. Ce n'est pas gênant, car une mesure ne change jamais.

## Index composés
L'égalité est placée avant l'intervalle ou le tri. Exemple : `{ 'meta.tank': 1, time: -1 }` choisit d'abord le réservoir, puis lit la période demandée.

## Pipelines d'agrégation
Ils sont dans `backend/src/controllers/history.controller.js`.
1. **Courbe :** `$match` (réservoir, période), `$group` avec `$dateTrunc` (moyenne par intervalle), `$sort`, `$project`. La courbe a environ 300 points au maximum, même sur 30 jours.
2. **Résumé :** `$match`, puis `$group` pour la moyenne, le minimum, le maximum et la part du temps avec la pompe en marche.
3. **Répartition :** `$match`, puis `$bucket` avec les seuils du réservoir comme limites.
4. **Cycles :** `$match`, puis `$group` pour le nombre et la durée moyenne.

## Rétention (TTL)
Les mesures sont supprimées après 30 jours et le journal après 180 jours. Sans cela, la base grossirait sans limite.
