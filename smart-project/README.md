# Smart Water Tank Management

Mini-projet IoT, Licence IDAI, FST Tanger. **Sujet 03.**
**Binôme :** Akhrikhar Zainab, Lazhar Dina

Deux réservoirs virtuels sont surveillés et commandés à distance. Une LED représente chaque pompe. **Valeur ajoutée : prévision de l'autonomie restante.**

## Fonctionnalités
- Mesures en direct, modes automatique (hystérésis) et manuel, commande de la pompe
- Seuils réglables par l'ADMIN et envoyés à l'ESP32
- Alertes : presque vide, presque plein, ESP32 hors ligne
- Historique avec filtre par période, statistiques et cycles de la pompe
- Comptes ADMIN et USER ; un USER voit seulement les réservoirs qui lui sont attribués
- Gestion des utilisateurs, des ESP32 et des réservoirs, journal d'audit

## Architecture
![Architecture](documentation/diagrammes/02_architecture.png)

| Dossier | Contenu |
|---|---|
| `esp32/` | programme de la carte (Arduino, C++) |
| `backend/` | API Node.js / Express, MQTT.js, Mongoose, JWT, bcrypt |
| `frontend/` | application React (Vite, Recharts) |
| `database/` | script du premier ADMIN, collections, index, analyse |
| `documentation/` | rapports, diagrammes, photos, collection Postman |

## MQTT
Préfixe : `kit-esp32/03/B/akhrikhar-lazhar` (modèle : `kit-esp32/<sujet>/<A|B>/<equipe>`)

| Topic | Sens | Contenu |
|---|---|---|
| `/telemetry` | ESP32 → backend | `deviceId`, `timestamp`, `source`, `tank`, `level`, `pump`, `mode`, `alert`, `rssi` |
| `/status` | ESP32 ou broker → backend | `online` ou `offline` (Last Will, retenu) |
| `/commands` | backend → ESP32 | `{"tank":"A","mode":"manual"}` ou `{"tank":"A","pump":"on"}` |
| `/config/A` | backend → ESP32 | seuils du réservoir (retenu) |

## Installation
Il faut Node.js 20 ou plus récent, MongoDB et un broker MQTT avec deux identifiants, `esp32` et `backend` : Mosquitto avec un fichier de mots de passe (`allow_anonymous false`). Le programme accepte aussi un broker en ligne avec TLS (`MQTT_TLS` à 1).

**1. Backend** (premier terminal)
```
cd backend
npm install
copy .env.example .env
```
Remplir `.env`, puis :
```
npm run seed
npm start
```
`npm run seed` crée le premier ADMIN avec le nom et le mot de passe écrits dans `.env`. C'est la seule façon de le créer.

**2. Frontend** (deuxième terminal)
```
cd frontend
npm install
npm run dev
```
Ouvrir http://localhost:5173

**3. ESP32 :** voir [esp32/README.md](esp32/README.md). Sans la carte, lancer le simulateur dans un troisième terminal :
```
cd backend
node tools/simulateur-esp32.js
```
Ne jamais lancer le simulateur et la carte en même temps.

## API REST
Toutes les routes commencent par `/api`. Sauf `/auth/login` et `/health`, elles demandent l'en-tête `Authorization: Bearer <token>`.

| Route | Rôle |
|---|---|
| `POST /auth/login`, `GET /auth/me`, `PATCH /auth/preferences` | tous |
| `GET /tanks`, `GET /tanks/:id`, `POST /tanks/:id/commands` | réservoirs autorisés |
| `GET /tanks/:id/measures`, `/stats`, `/cycles` avec `?from=&to=` | réservoirs autorisés |
| `GET /alerts`, `PATCH /alerts/:id/ack`, `GET /commands` | tous (données autorisées) |
| `POST /tanks`, `PATCH /tanks/:id`, `DELETE /tanks/:id` | ADMIN |
| `/users`, `/devices` (créer, lire, modifier, supprimer), `GET /audit` | ADMIN |

Collection Postman : `documentation/SmartWaterTank.postman_collection.json` (29 requêtes, **33 tests réussis, 0 erreur**)
Version publique : https://www.postman.com/akhrikhar-zainab-5497164/zainab-s-workspace/collection/ou6s07y/smart-water-tank-api-express

## Sécurité
- Mots de passe hachés avec bcrypt, token JWT qui expire après 8 heures
- Rôle et droits sur le réservoir vérifiés par le backend à chaque requête
- Données vérifiées par le backend et par l'ESP32, essais de connexion limités
- Broker MQTT avec mot de passe, identifiants différents pour la carte et le backend ; TLS possible avec un broker en ligne (non essayé)
- Secrets dans `.env` et `config.h`, jamais publiés

## État des tests
- Version finale testée et filmée avec la vraie carte ESP32 le 25/12/2026 : mesures en direct, commande des deux LED, alertes, droits du USER et détection hors ligne. Voir la [vidéo](https://drive.google.com/file/d/126eP66dzzWjMu86cqnfk-TtMiW7gx4U8/view?usp=sharing) ([copie dans le dépôt](documentation/video/Video_demo_version_finale.mp4)).
- Tests faits aussi avec le simulateur et un broker Mosquitto protégé par mot de passe (connexion anonyme refusée) : les 8 étapes du scénario de démonstration et la collection Postman réussissent.
- Le capteur HC-SR04 (mode réel) n'a pas été branché.

## Rapports
- [Rapport - Sujet 03 - Smart Water Tank Management - Equipe B](documentation/rapports/Rapport%20-%20Sujet%2003%20-%20Smart%20Water%20Tank%20Management%20-%20Equipe%20B.docx)
- [Partie 1 : matériel, ESP32 et MQTT](documentation/rapports/Rapport_partie_ESP32.docx) (Dina)
- [Partie 2 : serveur, base de données, application et tests](documentation/rapports/Rapport_Partie2_Serveur_Application.docx) (Zainab)

## Diagrammes
1. [Cas d'utilisation](documentation/diagrammes/01_cas_utilisation.png)
2. [Architecture](documentation/diagrammes/02_architecture.png)
3. [Séquence d'une mesure](documentation/diagrammes/03_sequence_mesure.png)
4. [Séquence d'une commande](documentation/diagrammes/04_sequence_commande.png)]
5. [Logique de la pompe](documentation/diagrammes/05_logique_pompe.png)
6. [Classes](documentation/diagrammes/06_classes.png)
7. [Collections et index](documentation/diagrammes/07_schema_donnees.png)
