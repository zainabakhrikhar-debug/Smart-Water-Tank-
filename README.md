# Smart Water Tank Management – Mini-projet IoT ESP32

Mini-projet IoT – Licence IDAI, FST Tanger
**Sujet 03 – Smart Water Tank Management**

Réservoirs virtuels avec niveau simulé (%), alertes presque vide/plein, LED = pompe avec hystérésis (modes auto/manuel), historique des cycles.
**Valeur ajoutée : prévision de l'autonomie restante.**
Application web sécurisée : comptes ADMIN / USER, API REST protégée par token JWT, alerte ESP32 hors ligne.
**Base de données MongoDB** : utilisateurs, mesures, cycles de pompe et journal des événements.

- **Binôme :** Akhrikhar Zainab – Lazhar Dina
- **Vidéo de démonstration :** https://drive.google.com/file/d/1pbAiCjy4Go1luno0zQnnQeHDERFEe4x6/view?usp=sharing (copie dans le dépôt : [docs/video](docs/video/Video_demo_Smart_Water_Tank_github.mp4))
- **Collection Postman :** https://www.postman.com/akhrikhar-zainab-5497164/zainab-s-workspace/collection/71q3wbv/smart-water-tank-api-v2-scurise

## 1. Fonctionnalités

| Fonction | Où ? |
|---|---|
| 2 réservoirs virtuels A et B, niveau simulé en % | ESP32 |
| LED = pompe (allumée = remplissage) | ESP32 |
| Hystérésis en mode auto : pompe ON à 20 %, OFF à 90 % | ESP32 |
| Mode manuel (application web, API ou bouton physique) | ESP32 + Node-RED |
| Sécurité : la pompe se coupe toujours à 100 % | ESP32 |
| Alertes presque vide (< 15 %) / presque plein (> 95 %) | ESP32 + Node-RED |
| **Prévision de l'autonomie** (temps avant 20 %, avant 0 %, avant plein) | Node-RED |
| Historique des cycles de pompe (MongoDB + fichier CSV) | Node-RED + MongoDB |
| Journal des événements (alertes, commandes, connexions, sécurité, appareil) | Node-RED |
| **Connexion avec comptes ADMIN / USER** (mots de passe hachés SHA-256 + sel) | Node-RED |
| **Gestion des utilisateurs** (créer, lister, supprimer) réservée à l'ADMIN | Node-RED |
| **API REST protégée par token JWT** : 401 sans token, 403 si rôle insuffisant | Node-RED |
| **Alerte ESP32 hors ligne** : Last Will MQTT + watchdog 10 s | ESP32 + Node-RED |
| **Base de données MongoDB** : collections `users`, `measures`, `cycles`, `events` avec index | Node-RED + MongoDB |

## 2. Architecture

```
 ┌──────────────┐  état JSON (1/s)   ┌──────────────────┐        ┌───────────────────────────┐
 │    ESP32     │ ─────────────────▶ │   Broker MQTT    │ ─────▶ │         Node-RED          │
 │ simulation   │                    │broker.hivemq.com │        │ - analyse, autonomie      │
 │ hystérésis   │ ◀───────────────── │      :1883       │ ◀───── │ - historique, journal     │
 │ LEDs, bouton │    commandes       │                  │        │ - watchdog hors ligne     │
 │ Last Will    │ ── "offline" ────▶ │                  │        │ - API REST + JWT (/api)   │
 └──────────────┘                    └──────────────────┘        │ - application web (/app)  │
                                                                 └──────▲─────────────▲──────┘
                                                    HTTP + Bearer token │             │ lecture / écriture
                                                                        │             ▼
                                    Navigateur (ADMIN/USER) et Postman         ┌───────────────────────┐
                                                                               │ MongoDB               │
                                                                               │ base smart_water_tank │
                                                                               │ users, measures,      │
                                                                               │ cycles, events        │
                                                                               └───────────────────────┘
```

### Topics MQTT

| Topic | Sens | Contenu |
|---|---|---|
| `idai/zainab/tank/A/state` | ESP32 → Node-RED | `{"tank":"A","level":63.2,"pump":1,"mode":"auto","alert":"none","rssi":-58}` |
| `idai/zainab/tank/A/cmd/mode` | Node-RED → ESP32 | `auto` ou `manual` |
| `idai/zainab/tank/A/cmd/pump` | Node-RED → ESP32 | `on` ou `off` (ignoré en mode auto) |
| `idai/zainab/tank/status` | ESP32 / broker → Node-RED | `online` (à la connexion), `offline` (Last Will, publié par le broker si l'ESP32 disparaît) |

### Rôles

| Action | USER | ADMIN |
|---|---|---|
| Voir les mesures en direct, l'historique et le journal | ✅ | ✅ |
| Changer le mode, commander la pompe | ✅ | ✅ |
| Lister, créer et supprimer des utilisateurs | ❌ (403) | ✅ |

## 3. Diagrammes

### 3.1 Cas d'utilisation (ADMIN / USER)
![Cas d'utilisation (ADMIN / USER)](docs/diagrammes/01_cas_utilisation.png)

### 3.2 Architecture générale
![Architecture générale](docs/diagrammes/02_architecture.png)

### 3.3 Séquence d'une mesure
![Séquence d'une mesure](docs/diagrammes/03_sequence_mesure.png)

### 3.4 Séquence d'une commande
![Séquence d'une commande](docs/diagrammes/04_sequence_commande.png)

### 3.5 Logique de la pompe
![Logique de la pompe](docs/diagrammes/05_logique_pompe.png)

### 3.6 Diagramme de classes
![Diagramme de classes](docs/diagrammes/06_classes.png)

### 3.7 Schéma des données
![Schéma des données](docs/diagrammes/07_schema_donnees.png)

Les données sont enregistrées dans la base **MongoDB `smart_water_tank`** :

| Collection | Contenu | Index |
|---|---|---|
| `users` | comptes : `username`, `role`, `salt`, `hash` (SHA-256), `created_at` | `username` (unique) |
| `measures` | chaque mesure reçue de l'ESP32 : `tank`, `time`, `level`, `pump`, `mode`, `alert`, `rssi` | `tank + time` ; `time` (TTL : mesures supprimées après 7 jours) |
| `cycles` | cycles de pompe : `n`, `tank`, `start`, `end`, `duration_s`, `level_start`, `level_end`, `mode` | `n` (unique) ; `tank + start` |
| `events` | journal : `time`, `type`, `user`, `message` | `time` ; `type + time` |

Node-RED garde aussi en mémoire l'état temps réel (niveaux, courbe, autonomie) et écrit une copie des cycles dans `historique_cycles.csv`.
Si MongoDB n'est pas lancé, l'application continue en mémoire et se reconnecte toute seule à MongoDB (nouvel essai toutes les 15 s).

## 4. Matériel et montage

### Matériel utilisé
| Composant | Quantité |
|---|---|
| ESP32 DevKit (ESP-WROOM-32, 30 broches, USB-C) | 1 |
| Breadboard 830 points | 1 |
| LED rouge (pompe A) et LED verte (pompe B) | 2 |
| Résistances 330 Ω (orange-orange-marron) | 2 |
| Bouton poussoir 4 pattes | 1 |
| Fils Dupont mâle-mâle et mâle-femelle | ~10 |
| Câble USB-C (données) | 1 |

### Branchements
| Composant | Broche ESP32 | Branchement |
|---|---|---|
| GND | GND | ligne bleue (–) de la breadboard = GND commun |
| LED A rouge (pompe A) | **D25** | D25 → résistance 330 Ω → patte longue (+) de la LED ; patte courte (–) → GND |
| LED B verte (pompe B) | **D26** | D26 → résistance 330 Ω → patte longue (+) de la LED ; patte courte (–) → GND |
| Bouton AUTO/MANUEL | **D4** | D4 → bouton (à cheval sur la rainure) → GND, résistance de tirage interne (INPUT_PULLUP) |

L'ESP32 reste **à côté** de la breadboard : il est relié avec des fils mâle-femelle (côté femelle sur la broche de l'ESP32).

Schéma des branchements :

![Schéma des branchements](docs/schema_branchements.png)

Photo du montage réel :

![Montage réel](docs/photos-prototype/montage_reel.jpg)

Un exemple de placement trou par trou est donné dans `docs/montage_breadboard.png` ; sur notre montage réel, les colonnes utilisées sont différentes, mais les connexions sont les mêmes.

## 5. Installation pas à pas

### 5.1 ESP32
1. Installer **Arduino IDE 2**.
2. *Fichier → Préférences* → URL de gestionnaire de cartes :
   `https://espressif.github.io/arduino-esp32/package_esp32_index.json`
3. *Outils → Carte → Gestionnaire de cartes* → installer **esp32** (Espressif).
4. *Croquis → Inclure une bibliothèque → Gérer les bibliothèques* → installer **PubSubClient**.
5. Ouvrir `esp32/smart_tank/smart_tank.ino` et modifier en haut : `WIFI_SSID`, `WIFI_PASS` et `PREFIX`.
6. Carte : **ESP32 Dev Module**, choisir le port COM, puis **Téléverser**.
7. Ouvrir le **Moniteur série** à 115200 bauds.

> ⚠️ L'ESP32 ne fonctionne qu'en WiFi **2,4 GHz** (le partage de connexion du téléphone marche très bien). Si aucun port COM n'apparaît : installer le pilote **CH340** ou **CP2102**, ou changer de câble USB.

### 5.2 MongoDB
1. Installer **MongoDB Community Server** (https://www.mongodb.com/try/download/community), en laissant cochés **« Install MongoD as a Service »** et **« Install MongoDB Compass »**.
2. MongoDB démarre tout seul sur `mongodb://127.0.0.1:27017`. Rien d'autre à créer : la base `smart_water_tank`, ses collections et ses index sont créés par Node-RED au premier démarrage.
3. Pour voir les données : ouvrir **MongoDB Compass** → **Connect** (`mongodb://localhost:27017`) → base `smart_water_tank`.

### 5.3 Node-RED
1. Installer **Node.js** (version LTS).
2. Dans un terminal : `npm install -g --unsafe-perm node-red`, puis lancer `node-red`.
3. Ouvrir http://localhost:1880 → *☰ → Importer* → choisir `node-red/flow.json` → **Importer** → **Déployer**.
   Node-RED installe tout seul le module `mongodb` au déploiement. Si un message d'erreur parle du module `mongodb`, fermer Node-RED, taper `cd %USERPROFILE%\.node-red` puis `npm install mongodb`, et relancer `node-red`.
   Le nœud **« Connexion MongoDB + utilisateurs »** doit afficher en vert : *MongoDB connecté*.
4. Si vous avez changé le `PREFIX` dans l'ESP32, changez-le aussi dans Node-RED, à **3 endroits** :
   - le nœud **« Initialisation »** : `global.set('prefix', ...)`
   - le nœud **« État des réservoirs »** : `VOTRE_PREFIXE/+/state`
   - le nœud **« Statut ESP32 »** : `VOTRE_PREFIXE/status`
   - (si MongoDB est sur une autre machine : changer `mongoUrl` dans le nœud **« Initialisation »**)
5. Application web : **http://localhost:1880/app**
6. Compte par défaut : **admin / admin123** (créé automatiquement dans la collection `users` au premier démarrage).

### 5.4 Postman
1. Postman → **Import** → `postman/SmartWaterTank.postman_collection.json`.
2. Les variables (`baseUrl`, `adminUser`, `adminPass`, `userUser`, `userPass`) sont dans l'onglet **Variables** de la collection.
3. Clic droit sur la collection → **Run collection** : les tokens sont enregistrés automatiquement et les 28 tests doivent être verts.

## 6. API REST

Toutes les routes, sauf `/api/login`, demandent le header `Authorization: Bearer <token>`.

| Méthode | URL | Rôle | Corps | Réponses |
|---|---|---|---|---|
| POST | `/api/login` | public | `{"username","password"}` | 200 + token, 401 |
| GET | `/api/me` | USER, ADMIN | – | 200 |
| GET | `/api/tanks` | USER, ADMIN | – | 200 : statut ESP32 + état de MongoDB + réservoirs + autonomie + mesures récentes |
| GET | `/api/history[?tank=A]` | USER, ADMIN | – | 200 : cycles de pompe (lus dans MongoDB) |
| GET | `/api/events[?type=ALERTE]` | USER, ADMIN | – | 200 : journal (lu dans MongoDB) |
| POST | `/api/tanks/:id/mode` | USER, ADMIN | `{"mode":"auto"\|"manual"}` | 200, 400, 503 (ESP32 hors ligne) |
| POST | `/api/tanks/:id/pump` | USER, ADMIN | `{"state":"on"\|"off"}` | 200, 400, 409 (mode auto), 503 |
| GET | `/api/users` | **ADMIN** | – | 200, 403 |
| POST | `/api/users` | **ADMIN** | `{"username","password","role"}` | 201, 400, 409, 403 |
| DELETE | `/api/users/:username` | **ADMIN** | – | 200, 400, 404, 403 |

Codes d'erreur de sécurité :
- **401 Unauthorized** : pas de token, token falsifié ou expiré (durée de validité : 8 h)
- **403 Forbidden** : token valide mais rôle insuffisant (un USER qui veut gérer les utilisateurs). Chaque refus est inscrit dans le journal (type SECURITE).

## 7. Fonctionnement détaillé

### Hystérésis (mode auto)
```
niveau <= 20 %  → pompe ON
niveau >= 90 %  → pompe OFF
entre les deux  → la pompe garde son état précédent
```
Sans hystérésis, la pompe s'allumerait et s'éteindrait en boucle autour d'un seul seuil, ce qui l'use.

### Prévision de l'autonomie (valeur ajoutée)
1. Vitesse de variation à chaque message : `v = Δniveau / Δt` (en %/s).
2. Pompe OFF : vitesse de **consommation**. Pompe ON : vitesse **nette de remplissage**.
3. Lissage par une **moyenne glissante sur les 30 dernières mesures**.
4. Temps avant 20 % = `(niveau − 20) / v_conso`, temps avant vide = `niveau / v_conso`, temps avant plein = `(90 − niveau) / v_remplissage`.

### Détection ESP32 hors ligne (2 mécanismes)
1. **Last Will MQTT** : à la connexion, l'ESP32 confie au broker un message `offline` (retenu). Si la connexion est coupée brutalement, le broker le publie tout seul.
2. **Watchdog Node-RED** : toutes les 2 s, si aucune mesure n'est arrivée depuis **10 s**, l'ESP32 est déclaré hors ligne (cas d'une coupure de courant sans fermeture de la connexion).

Ensuite : bannière rouge + notification dans l'application, événement dans le journal, et commandes refusées (503). Dès que les mesures reviennent, l'ESP32 repasse « en ligne » automatiquement.

### Sécurité
- Mots de passe **jamais stockés en clair** : SHA-256 avec un sel aléatoire par utilisateur (collection `users` de MongoDB).
- **JWT signé HS256** (secret aléatoire généré au démarrage), avec une expiration.
- Vérification du rôle sur **chaque route**, côté serveur (masquer le menu dans la page ne suffit pas).

## 8. Scénario de soutenance (10 min)

| Temps | Étape | Ce qu'on montre |
|---|---|---|
| 0:00 | Présentation | Le montage (ESP32, 2 LEDs, bouton) et l'architecture (schéma section 2) |
| 1:00 | **1. Connexion ADMIN** | `/app` → admin / admin123 → badge ADMIN, menu « Utilisateurs » visible |
| 2:00 | **2. Création d'un utilisateur** | Utilisateurs → créer `etudiant` / `user123` / USER → il apparaît dans la liste |
| 3:00 | **3. Connexion USER** | Déconnexion → connexion `etudiant` → badge USER, **pas** de menu Utilisateurs |
| 3:30 | **4. Mesure en direct** | Les niveaux baissent chaque seconde, la courbe et l'autonomie se mettent à jour ; à 20 % la LED s'allume toute seule |
| 5:00 | **5. Commande à distance** | Réservoir A → « Manuel » → « Pompe ON » : **la vraie LED s'allume** → « Pompe OFF » |
| 6:00 | **6. Historique** | Onglet Historique : cycles de pompe + journal (commandes faites par `etudiant`) ; les mêmes données dans **MongoDB Compass** (collections `cycles`, `events`, `users`) |
| 7:00 | **7. Accès API interdit** | Postman : `GET /api/tanks` sans token → **401** ; `GET /api/users` avec le token USER → **403** ; le journal affiche « Accès interdit (403) » |
| 8:30 | **8. Coupure de l'ESP32** | Débrancher le câble USB → en ≤ 10 s : bannière rouge « ESP32 HORS LIGNE », boutons désactivés, événement APPAREIL dans le journal → rebrancher → « ESP32 en ligne » |
| 9:30 | Conclusion | Valeur ajoutée (autonomie) et améliorations possibles |

## 9. Structure du dépôt
```
Smart-Water-Tank-/
├── README.md
├── docs/
│   ├── CONTRAT_INTERFACE.md           règles communes ESP32 / Node-RED
│   ├── montage_breadboard.png         montage trou par trou
│   ├── schema_branchements.png        schéma des branchements
│   ├── diagrammes/                    les 7 diagrammes de la section 3
│   ├── photos-prototype/              photo du montage réel
│   └── rapport/                       rapports : partie ESP32, partie serveur, rapport complet
├── esp32/
│   ├── README.md
│   └── smart_tank/smart_tank.ino      code ESP32
├── node-red/flow.json                 flow à importer (application web + API + MQTT + MongoDB)
├── postman/SmartWaterTank.postman_collection.json
└── tools/simulateur_esp32.js          simule l'ESP32 (tests sans la carte)
```
Créés à l'exécution : la base MongoDB `smart_water_tank` et le fichier `historique_cycles.csv` (dans le dossier de travail de Node-RED).

## 10. Améliorations possibles
- Vrai capteur de niveau (ultrason HC-SR04) et vraie pompe via un module relais
- Buzzer pour les alertes et potentiomètre pour régler la consommation en direct
- HTTPS et broker MQTT privé avec identifiants (au lieu du broker public)
- Graphiques de l'historique enregistré dans MongoDB (MongoDB Charts ou Grafana), et MongoDB protégé par un utilisateur et un mot de passe
- Notifications Telegram / e-mail lors des alertes
- Prévision plus fine (régression linéaire, profils de consommation selon l'heure)
