# ESP32

Le programme simule deux réservoirs, commande une LED par pompe et échange avec le backend en MQTT, avec un identifiant et un mot de passe.

| Broche | Élément |
|---|---|
| D25 | LED rouge (pompe A) avec résistance 330 Ω |
| D26 | LED verte (pompe B) avec résistance 330 Ω |
| D4 | bouton auto / manuel |
| D18, D19 | capteur HC-SR04 (seulement si `MODE_SIMULATION` vaut 0) |
| GND | masse commune |

## Installation
1. Dans Arduino IDE 2, installer la carte **esp32** (Espressif) et les bibliothèques **PubSubClient** et **ArduinoJson** (version 7).
2. Copier `config/config.example.h` dans `src/main/` sous le nom `config.h`, puis le remplir.
3. Ouvrir `src/main/main.ino`, choisir **ESP32 Dev Module** et le port COM, puis téléverser.

Arduino IDE demande que `main.ino` soit dans un dossier `main` : c'est pour cela qu'il est dans `src/main/`.

`config.h` contient les mots de passe : il est ignoré par Git et ne doit jamais être publié.

## Simulation ou capteur
`MODE_SIMULATION` vaut 1 (niveaux simulés, `source: "simulated"`) ou 0 (réservoir A mesuré par un HC-SR04, `source: "real"`). Le réservoir B reste simulé. Attention : la sortie ECHO du HC-SR04 est en 5 V, il faut un pont diviseur avant D19.

## État des tests
Le programme compile pour ESP32 Dev Module dans les deux modes. Le mode simulation a été testé et filmé sur la carte le 25/12/2026 (voir `documentation/video/`). Le mode capteur n'a pas été essayé.

## Sans la carte
`backend/tools/simulateur-esp32.js` envoie les mêmes messages.
