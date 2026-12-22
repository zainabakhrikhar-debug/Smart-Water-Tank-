# Contrat d'interface – Smart Water Tank (à respecter par les 2 parties)

Ce document fixe ce qui relie la **Partie 1 (ESP32)** et la **Partie 2 (Node-RED)**.
Personne ne le modifie seul : tout changement est décidé à deux.

## 1. Broker MQTT
- Hôte : `broker.hivemq.com`, port `1883` (sans identifiants)
- Préfixe commun : `idai/zainab/tank` (le même partout : ESP32, simulateur, Node-RED)

## 2. Topics

| Topic | Qui publie | Qui écoute | Contenu |
|---|---|---|---|
| `idai/zainab/tank/A/state` et `.../B/state` | ESP32, toutes les secondes | Node-RED | JSON d'état (voir §3) |
| `idai/zainab/tank/A/cmd/mode` et `.../B/cmd/mode` | Node-RED | ESP32 | texte `auto` ou `manual` |
| `idai/zainab/tank/A/cmd/pump` et `.../B/cmd/pump` | Node-RED | ESP32 | texte `on` ou `off` (ignoré en mode auto) |
| `idai/zainab/tank/status` | ESP32 (`online`, retenu) et broker (`offline`, Last Will retenu) | Node-RED | texte `online` ou `offline` |

## 3. JSON d'état (ESP32 → Node-RED)
```json
{"tank":"A","level":63.2,"pump":1,"mode":"auto","alert":"none","rssi":-58}
```
| Champ | Type | Valeurs |
|---|---|---|
| tank | texte | `"A"` ou `"B"` |
| level | nombre | 0.0 à 100.0 (%) |
| pump | entier | 1 = ON, 0 = OFF |
| mode | texte | `"auto"` ou `"manual"` |
| alert | texte | `"none"`, `"low"` (< 15 %), `"high"` (> 95 %) |
| rssi | entier | force du WiFi (dBm) |

## 4. Règles de fonctionnement (côté ESP32)
- Hystérésis en mode auto : pompe ON si niveau ≤ 20 %, OFF si niveau ≥ 90 %, sinon l'état ne change pas.
- Sécurité : pompe toujours OFF à 100 %, même en manuel.
- Bouton physique (D4) : bascule AUTO ↔ MANUEL pour les 2 réservoirs.
- Sans WiFi : le mode auto continue de fonctionner.

## 5. Règles côté Node-RED
- ESP32 hors ligne si : message `offline` sur `.../status`, OU aucun `state` reçu depuis 10 s.
- Commandes refusées (HTTP 503) quand l'ESP32 est hors ligne.
- Commande de pompe refusée (HTTP 409) quand le réservoir est en mode auto.

## 6. Pour tester chacun de son côté
- **Partie 2 sans la carte** : `tools/simulateur_esp32.js` (se comporte exactement comme l'ESP32).
- **Partie 1 sans Node-RED** : un client MQTT comme *MQTT Explorer* ou le client web HiveMQ, abonné à `idai/zainab/tank/#`.
