# Smart Water Tank Management – Mini-projet IoT ESP32

Mini-projet IoT – Licence IDAI, FST Tanger – **Sujet 03**
**Binôme :** Akhrikhar Zainab – Lazhar Dina

Deux réservoirs d'eau virtuels sont surveillés et commandés à distance. Une LED représente chaque pompe (hystérésis en mode automatique, mode manuel, alertes, historique des cycles).
**Valeur ajoutée : prévision de l'autonomie restante.**

## ➜ Version finale : dossier [`smart-project/`](smart-project/)

Conforme au cahier des charges : **ESP32 + MQTT, Node.js / Express, React, MongoDB, JWT, bcrypt, Git / GitHub**.

| Dossier | Contenu | Responsable |
|---|---|---|
| [`smart-project/esp32/`](smart-project/esp32/) | Programme de la carte (Arduino, C++), mode simulation | Dina |
| [`smart-project/backend/`](smart-project/backend/) | API Express, MQTT.js, Mongoose, JWT, bcrypt, simulateur | Zainab (code écrit avec Dina) |
| [`smart-project/frontend/`](smart-project/frontend/) | Application React (Vite, Recharts) : espaces ADMIN et USER | Zainab (code écrit avec Dina) |
| [`smart-project/database/`](smart-project/database/) | Script de seed du premier ADMIN, collections, index, analyse de la persistance | Zainab |
| [`smart-project/documentation/`](smart-project/documentation/) | Diagrammes, collection Postman, rapports, captures, photos | Dina et Zainab |

Installation, topics MQTT, API et sécurité : voir [`smart-project/README.md`](smart-project/README.md).

## Livrables

| Livrable | Lien |
|---|---|
| Code source | [`smart-project/`](smart-project/) |
| Documentation API (Postman) | https://www.postman.com/akhrikhar-zainab-5497164/zainab-s-workspace/collection/ou6s07y/smart-water-tank-api-express (29 requêtes, 33 tests réussis, 0 erreur) |
| Rapport complet | [Rapport - Sujet 03 - Smart Water Tank Management - Equipe B](smart-project/documentation/rapports/Rapport%20-%20Sujet%2003%20-%20Smart%20Water%20Tank%20Management%20-%20Equipe%20B.docx) |
| Rapport partie 1 (matériel, ESP32, MQTT) | [`Rapport_partie_ESP32.docx`](smart-project/documentation/rapports/Rapport_partie_ESP32.docx) – Dina |
| Rapport partie 2 (serveur, base, application, tests) | [`Rapport_Partie2_Serveur_Application.docx`](smart-project/documentation/rapports/Rapport_Partie2_Serveur_Application.docx) – Zainab |
| Captures de la version finale | [`smart-project/documentation/captures/`](smart-project/documentation/captures/) |
| Vidéo de la version finale, avec la vraie carte | https://drive.google.com/file/d/126eP66dzzWjMu86cqnfk-TtMiW7gx4U8/view?usp=sharing (copie : [`Video_demo_version_finale.mp4`](smart-project/documentation/video/Video_demo_version_finale.mp4)) |
| Vidéo de la première version (Node-RED) | https://drive.google.com/file/d/1pbAiCjy4Go1luno0zQnnQeHDERFEe4x6/view?usp=sharing |

## État des tests

- La version finale (Express et React) a été testée et filmée avec la vraie carte ESP32 le 25/12/2026 : mesures en direct, commande des deux LED, alertes, droits du USER et détection hors ligne.
- Elle a aussi été testée avec le simulateur et un broker **Mosquitto authentifié** (connexion anonyme refusée, identifiants séparés `esp32` et `backend`) : les 8 étapes du scénario de démonstration et la collection Postman réussissent.
- Le capteur HC-SR04 (mode réel) n'a pas été branché : les niveaux sont simulés par la carte.

## Première version (historique)

Les dossiers à la racine – [`node-red/`](node-red/), [`postman/`](postman/), [`esp32/smart_tank/`](esp32/smart_tank/), [`tools/`](tools/) et [`docs/`](docs/) – contiennent la **première version** du projet, réalisée avec Node-RED. Elle a servi à tester et filmer le montage réel. Ils sont conservés pour l'historique ; la version à évaluer est dans `smart-project/`.
