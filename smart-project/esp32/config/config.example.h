// Copier ce fichier dans src/main/ sous le nom config.h, puis le remplir.
// config.h contient des mots de passe : il ne doit jamais etre publie.
#pragma once

#define WIFI_SSID   "NOM_DU_WIFI"
#define WIFI_PASS   "MOT_DE_PASSE_WIFI"

// HiveMQ Cloud, avec l'identifiant reserve a la carte
#define MQTT_HOST   "VOTRE-CLUSTER.s1.eu.hivemq.cloud"
#define MQTT_PORT   8883
#define MQTT_USER   "esp32"
#define MQTT_PASS   "MOT_DE_PASSE_MQTT"

// kit-esp32/<sujet>/<A|B>/<equipe>, le meme que dans backend/.env
#define MQTT_PREFIX "kit-esp32/03/A/akhrikhar-lazhar"
#define DEVICE_ID   "esp32-01"

// 1 : niveaux simules    0 : capteur ultrason HC-SR04 pour le reservoir A
#define MODE_SIMULATION 1
#define PIN_TRIG        18
#define PIN_ECHO        19
#define DISTANCE_VIDE   30.0   // cm entre le capteur et l'eau, reservoir vide
#define DISTANCE_PLEIN  5.0    // cm, reservoir plein
