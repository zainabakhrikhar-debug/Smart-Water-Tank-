# Partie 1 : ESP32

Ce programme simule deux réservoirs (A et B), commande une LED par pompe et envoie l'état en MQTT chaque seconde.

| Broche | Élément |
|---|---|
| D25 | LED rouge (pompe A) avec résistance 220 Ω |
| D26 | LED verte (pompe B) avec résistance 220 Ω |
| D4 | bouton auto / manuel |
| GND | masse commune |

## Utilisation
1. Installer la carte **esp32** (Espressif) et la bibliothèque **PubSubClient** dans Arduino IDE 2.
2. Ouvrir `smart_tank/smart_tank.ino` et mettre le nom et le mot de passe du WiFi (2,4 GHz).
3. Choisir **ESP32 Dev Module** et le port COM, puis téléverser.
4. Ouvrir le Moniteur série à 115200.

Ne pas publier le fichier avec le vrai mot de passe WiFi.
