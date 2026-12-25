#include <WiFi.h>
#include <PubSubClient.h>
#include <ArduinoJson.h>
#include <time.h>
#include "config.h"
#if MQTT_TLS
#include <WiFiClientSecure.h>
#include "certificat.h"
#endif

// broches
const int PIN_LED_A = 25;
const int PIN_LED_B = 26;
const int PIN_BTN   = 4;

struct Reservoir {
  char  id;
  int   pinLed;
  float niveau;
  bool  pompe;
  bool  manuel;
  float conso;
  float debitPompe;
  const char* alerte;
  bool  reel;
  // seuils en %, modifiables depuis l'application
  float pompeOn;
  float pompeOff;
  float alerteBas;
  float alerteHaut;
};

// niveau de depart, consommation et debit de chaque reservoir
Reservoir tanks[2] = {
  {'A', PIN_LED_A, 70.0, false, false, 0.50, 2.0, "none", MODE_SIMULATION == 0, 20, 90, 15, 95},
  {'B', PIN_LED_B, 45.0, false, false, 0.35, 1.6, "none", false, 20, 90, 15, 95}
};

#if MQTT_TLS
WiFiClientSecure wifiClient;
#else
WiFiClient wifiClient;
#endif
PubSubClient mqtt(wifiClient);

unsigned long dernierTick      = 0;
unsigned long dernierEssaiWifi = 0;
unsigned long dernierEssaiMqtt = 0;
bool publierMaintenant = false;

int  dernierEtatBtn   = HIGH;
unsigned long dernierChangementBtn = 0;

// le niveau baisse, et il monte si la pompe marche
void simuler(Reservoir &r, float dt) {
  float conso = r.conso;

  conso *= random(80, 121) / 100.0;

  r.niveau -= conso * dt;
  if (r.pompe) r.niveau += r.debitPompe * dt;

  r.niveau = constrain(r.niveau, 0.0f, 100.0f);
}

// capteur HC-SR04 : distance mesuree -> niveau en %
void mesurer(Reservoir &r) {
  digitalWrite(PIN_TRIG, LOW);
  delayMicroseconds(2);
  digitalWrite(PIN_TRIG, HIGH);
  delayMicroseconds(10);
  digitalWrite(PIN_TRIG, LOW);

  long duree = pulseIn(PIN_ECHO, HIGH, 25000);
  if (duree == 0) return;   // pas d'echo : on garde l'ancien niveau
  float cm = duree * 0.0343 / 2;
  r.niveau = constrain((DISTANCE_VIDE - cm) / (DISTANCE_VIDE - DISTANCE_PLEIN) * 100.0f, 0.0f, 100.0f);
}

// hysteresis : entre les deux seuils, la pompe garde son etat
void deciderPompe(Reservoir &r) {
  if (!r.manuel) {
    if (r.niveau <= r.pompeOn)       r.pompe = true;
    else if (r.niveau >= r.pompeOff) r.pompe = false;
  }

  // securite anti-debordement
  if (r.niveau >= 100.0) r.pompe = false;

  digitalWrite(r.pinLed, r.pompe ? HIGH : LOW);
}

void verifierAlertes(Reservoir &r) {
  if (r.niveau < r.alerteBas)       r.alerte = "low";
  else if (r.niveau > r.alerteHaut) r.alerte = "high";
  else                             r.alerte = "none";
}

// date au format ISO, vide si l'heure n'est pas encore recue
String horodatage() {
  time_t t = time(nullptr);
  if (t < 1700000000) return "";
  struct tm utc;
  gmtime_r(&t, &utc);
  char texte[25];
  strftime(texte, sizeof(texte), "%Y-%m-%dT%H:%M:%SZ", &utc);
  return String(texte);
}

// envoi du JSON
void publierEtat(Reservoir &r) {
  String heure = horodatage();
  if (!mqtt.connected() || heure == "") return;

  JsonDocument doc;
  doc["deviceId"]  = DEVICE_ID;
  doc["timestamp"] = heure;
  doc["source"]    = r.reel ? "real" : "simulated";
  doc["tank"]      = String(r.id);
  doc["level"]     = round(r.niveau * 10) / 10.0;
  doc["pump"]      = r.pompe;
  doc["mode"]      = r.manuel ? "manual" : "auto";
  doc["alert"]     = r.alerte;
  doc["rssi"]      = WiFi.RSSI();

  char json[256];
  serializeJson(doc, json, sizeof(json));
  mqtt.publish(MQTT_PREFIX "/telemetry", json);
}

void publierStatut(const char* statut) {
  String json = String("{\"deviceId\":\"" DEVICE_ID "\",\"status\":\"") + statut + "\"}";
  mqtt.publish(MQTT_PREFIX "/status", json.c_str(), true);
}

// seuils recus : refuses s'ils ne sont pas dans le bon ordre
void changerSeuils(Reservoir &r, JsonDocument &doc) {
  float bas = doc["alertLow"] | -1.0f, on = doc["pumpOn"] | -1.0f;
  float off = doc["pumpOff"] | -1.0f, haut = doc["alertHigh"] | -1.0f;
  if (bas < 0 || bas >= on || on >= off || off >= haut || haut > 100) {
    Serial.println("[MQTT] seuils refuses");
    return;
  }
  r.alerteBas = bas;
  r.pompeOn = on;
  r.pompeOff = off;
  r.alerteHaut = haut;
}

// ordres recus : {"tank":"A","mode":"manual"} ou {"tank":"A","pump":"on"}
void recevoirMessage(char* topic, byte* payload, unsigned int len) {
  JsonDocument doc;
  if (deserializeJson(doc, payload, len)) {
    Serial.println("[MQTT] message invalide");
    return;
  }
  String t = String(topic);
  String id = doc["tank"] | "";
  String mode = doc["mode"] | "";
  String pompe = doc["pump"] | "";
  Serial.printf("[MQTT] recu sur %s pour %s\n", topic, id.c_str());

  for (Reservoir &r : tanks) {
    if (id != String(r.id)) continue;

    if (t.startsWith(MQTT_PREFIX "/config/")) {
      changerSeuils(r, doc);
      continue;
    }

    if (mode == "auto")        r.manuel = false;
    else if (mode == "manual") r.manuel = true;

    if (r.manuel) {
      if (pompe == "on")       r.pompe = true;
      else if (pompe == "off") r.pompe = false;
    }
  }
  publierMaintenant = true;
}

// reconnexion wifi et mqtt avec millis()
void gererReseau() {
  if (WiFi.status() != WL_CONNECTED) {
    if (millis() - dernierEssaiWifi > 10000) {
      Serial.println("[WiFi] connexion...");
      WiFi.disconnect();
      WiFi.begin(WIFI_SSID, WIFI_PASS);
      dernierEssaiWifi = millis();
    }
    return;
  }

  if (!mqtt.connected()) {
    if (millis() - dernierEssaiMqtt > 5000) {
      dernierEssaiMqtt = millis();
      String clientId = "esp32-tank-" + String((uint32_t)ESP.getEfuseMac(), HEX);
      Serial.print("[MQTT] connexion au broker... ");
      // last will : offline
      if (mqtt.connect(clientId.c_str(), MQTT_USER, MQTT_PASS, MQTT_PREFIX "/status", 1, true,
                       "{\"deviceId\":\"" DEVICE_ID "\",\"status\":\"offline\"}")) {
        Serial.println("OK");
        publierStatut("online");
        mqtt.subscribe(MQTT_PREFIX "/commands", 1);
        mqtt.subscribe(MQTT_PREFIX "/config/+", 1);
      } else {
        Serial.printf("echec (code %d)\n", mqtt.state());
      }
    }
    return;
  }

  mqtt.loop();
}

// bouton avec anti-rebond de 50 ms
void lireBouton() {
  int etat = digitalRead(PIN_BTN);
  if (etat != dernierEtatBtn && millis() - dernierChangementBtn > 50) {
    dernierChangementBtn = millis();
    dernierEtatBtn = etat;
    if (etat == LOW) {
      bool nouveauManuel = !tanks[0].manuel;
      for (Reservoir &r : tanks) r.manuel = nouveauManuel;
      Serial.printf("[BOUTON] mode -> %s\n", nouveauManuel ? "MANUEL" : "AUTO");
      publierMaintenant = true;
    }
  }
}

void setup() {
  Serial.begin(115200);
  delay(200);
  Serial.println("\n=== Smart Water Tank ===");

  pinMode(PIN_LED_A, OUTPUT);
  pinMode(PIN_LED_B, OUTPUT);
  pinMode(PIN_BTN, INPUT_PULLUP);

#if MODE_SIMULATION == 0
  pinMode(PIN_TRIG, OUTPUT);
  pinMode(PIN_ECHO, INPUT);
#endif

  randomSeed(esp_random());

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  dernierEssaiWifi = millis();

  configTime(0, 0, "pool.ntp.org", "time.google.com");

#if MQTT_TLS
  wifiClient.setCACert(CERTIFICAT_RACINE);
  wifiClient.setHandshakeTimeout(10);
#endif
  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setBufferSize(512);
  mqtt.setSocketTimeout(5);
  mqtt.setCallback(recevoirMessage);
}

void loop() {
  gererReseau();
  lireBouton();

  if (millis() - dernierTick >= 1000) {
    float dt = (millis() - dernierTick) / 1000.0;
    if (dernierTick == 0) dt = 1.0;
    dernierTick = millis();

    for (Reservoir &r : tanks) {
      if (r.reel) mesurer(r);
      else        simuler(r, dt);
      deciderPompe(r);
      verifierAlertes(r);
      publierEtat(r);

      Serial.printf("[%c] niveau=%5.1f %%  pompe=%s  mode=%s  alerte=%s\n",
                    r.id, r.niveau, r.pompe ? "ON " : "OFF",
                    r.manuel ? "MANUEL" : "AUTO", r.alerte);
    }

    publierMaintenant = false;
  }

  if (publierMaintenant) {
    for (Reservoir &r : tanks) { deciderPompe(r); publierEtat(r); }
    publierMaintenant = false;
  }
}
