/*
 * ============================================================
 *  SMART WATER TANK MANAGEMENT  -  Mini-projet IoT ESP32
 *  Licence IDAI - FST Tanger
 * ============================================================
 *  Ce que fait ce programme :
 *   - simule 2 reservoirs virtuels (A et B) avec un niveau en %
 *   - LED = pompe (allumee = la pompe remplit le reservoir)
 *   - mode AUTO : hysteresis (pompe ON a 20 %, OFF a 90 %)
 *   - mode MANUEL : la pompe obeit au dashboard / a l'API
 *   - securite : la pompe se coupe toujours a 100 %
 *   - alertes : presque vide (< 15 %) / presque plein (> 95 %)
 *   - bouton physique : bascule AUTO <-> MANUEL
 *   - envoie l'etat chaque seconde en MQTT (JSON)
 *   - continue a fonctionner en AUTO meme sans WiFi
 *   - statut "online"/"offline" (Last Will MQTT) pour l'alerte hors ligne
 *
 *  Bibliotheque a installer : PubSubClient (Nick O'Leary)
 * ============================================================
 */

#include <WiFi.h>
#include <PubSubClient.h>

// ================== 1. A MODIFIER ==================
const char* WIFI_SSID = "NOM_DU_WIFI";
const char* WIFI_PASS = "MOT_DE_PASSE_WIFI";

const char* MQTT_HOST = "broker.hivemq.com";   // broker public gratuit
const int   MQTT_PORT = 1883;

// Prefixe des topics : mettez vos prenoms pour ne pas recevoir
// les messages des autres binomes (le meme que dans Node-RED !)
const char* PREFIX = "idai/zainab/tank";

// ================== 2. BROCHES (voir le schema de montage) ==================
const int PIN_LED_A = 25;   // D25 -> resistance 220 ohms -> LED rouge (pompe A)
const int PIN_LED_B = 26;   // D26 -> resistance 220 ohms -> LED verte (pompe B)
const int PIN_BTN   = 4;    // D4  -> bouton -> GND (pull-up interne)

// ================== 3. SEUILS ==================
const float SEUIL_POMPE_ON  = 20.0;  // hysteresis : on demarre a 20 %
const float SEUIL_POMPE_OFF = 90.0;  // hysteresis : on arrete a 90 %
const float ALERTE_BAS      = 15.0;  // alerte presque vide
const float ALERTE_HAUT     = 95.0;  // alerte presque plein

// ================== 4. LES RESERVOIRS ==================
struct Reservoir {
  char  id;           // 'A' ou 'B'
  int   pinLed;       // LED qui represente la pompe
  float niveau;       // niveau simule en % (0 a 100)
  bool  pompe;        // true = pompe en marche
  bool  manuel;       // true = mode manuel, false = mode auto
  float conso;        // vitesse de consommation (% par seconde)
  float debitPompe;   // vitesse de remplissage de la pompe (% par seconde)
  const char* alerte; // "none", "low" ou "high"
};

Reservoir tanks[2] = {
  {'A', PIN_LED_A, 70.0, false, false, 0.50, 2.0, "none"},
  {'B', PIN_LED_B, 45.0, false, false, 0.35, 1.6, "none"}
};

WiFiClient   wifiClient;
PubSubClient mqtt(wifiClient);

unsigned long dernierTick      = 0;
unsigned long dernierEssaiWifi = 0;
unsigned long dernierEssaiMqtt = 0;
bool publierMaintenant = false;

// Bouton (anti-rebond)
int  dernierEtatBtn   = HIGH;
unsigned long dernierChangementBtn = 0;

// ============================================================
//  SIMULATION : le reservoir se vide, la pompe le remplit
// ============================================================
void simuler(Reservoir &r, float dt) {
  float conso = r.conso;

  // Un peu de hasard (+/- 20 %) pour faire realiste
  conso *= random(80, 121) / 100.0;

  r.niveau -= conso * dt;                     // les gens consomment
  if (r.pompe) r.niveau += r.debitPompe * dt; // la pompe remplit

  r.niveau = constrain(r.niveau, 0.0f, 100.0f); // jamais < 0 ni > 100
}

// ============================================================
//  DECISION DE LA POMPE (hysteresis en mode auto)
// ============================================================
void deciderPompe(Reservoir &r) {
  if (!r.manuel) {
    if (r.niveau <= SEUIL_POMPE_ON)       r.pompe = true;   // presque vide -> ON
    else if (r.niveau >= SEUIL_POMPE_OFF) r.pompe = false;  // assez plein  -> OFF
    // entre 20 et 90 : on garde l'etat precedent (c'est l'hysteresis)
  }

  // Securite (meme en manuel) : on ne deborde jamais
  if (r.niveau >= 100.0) r.pompe = false;

  digitalWrite(r.pinLed, r.pompe ? HIGH : LOW);
}

// ============================================================
//  ALERTES
// ============================================================
void verifierAlertes(Reservoir &r) {
  if (r.niveau < ALERTE_BAS)       r.alerte = "low";
  else if (r.niveau > ALERTE_HAUT) r.alerte = "high";
  else                             r.alerte = "none";
}

// ============================================================
//  MQTT : envoyer l'etat
// ============================================================
void publierEtat(Reservoir &r) {
  if (!mqtt.connected()) return;

  char topic[80];
  snprintf(topic, sizeof(topic), "%s/%c/state", PREFIX, r.id);

  char json[200];
  snprintf(json, sizeof(json),
           "{\"tank\":\"%c\",\"level\":%.1f,\"pump\":%d,\"mode\":\"%s\",\"alert\":\"%s\",\"rssi\":%d}",
           r.id, r.niveau, r.pompe ? 1 : 0,
           r.manuel ? "manual" : "auto",
           r.alerte, WiFi.RSSI());

  mqtt.publish(topic, json);
}

// ============================================================
//  MQTT : recevoir les ordres
//  <PREFIX>/A/cmd/mode  -> "auto" ou "manual"
//  <PREFIX>/A/cmd/pump  -> "on" ou "off" (seulement en manuel)
// ============================================================
void recevoirMessage(char* topic, byte* payload, unsigned int len) {
  String t = String(topic);
  String msg = "";
  for (unsigned int i = 0; i < len; i++) msg += (char)payload[i];
  msg.trim();
  msg.toLowerCase();

  Serial.printf("[MQTT] ordre recu : %s -> %s\n", topic, msg.c_str());

  for (Reservoir &r : tanks) {
    String base = String(PREFIX) + "/" + r.id + "/cmd/";

    if (t == base + "mode") {
      if (msg == "auto")                         r.manuel = false;
      else if (msg == "manual" || msg == "manuel") r.manuel = true;
    }

    if (t == base + "pump" && r.manuel) {        // en auto, on ignore
      if (msg == "on")       r.pompe = true;
      else if (msg == "off") r.pompe = false;
    }
  }
  publierMaintenant = true;
}

// ============================================================
//  RESEAU : reconnexion sans bloquer le programme
// ============================================================
void gererReseau() {
  if (WiFi.status() != WL_CONNECTED) {
    if (millis() - dernierEssaiWifi > 10000) {
      Serial.println("[WiFi] connexion...");
      WiFi.disconnect();
      WiFi.begin(WIFI_SSID, WIFI_PASS);
      dernierEssaiWifi = millis();
    }
    return;   // pas de WiFi : le mode auto continue quand meme
  }

  if (!mqtt.connected()) {
    if (millis() - dernierEssaiMqtt > 5000) {
      dernierEssaiMqtt = millis();
      String clientId = "esp32-tank-" + String((uint32_t)ESP.getEfuseMac(), HEX);
      Serial.print("[MQTT] connexion au broker... ");
      // "Last Will" : si l'ESP32 disparait (coupure, debranchement),
      // le broker publie tout seul "offline" sur <PREFIX>/status
      String statusTopic = String(PREFIX) + "/status";
      if (mqtt.connect(clientId.c_str(), statusTopic.c_str(), 1, true, "offline")) {
        Serial.println("OK");
        mqtt.publish(statusTopic.c_str(), "online", true);   // message retenu
        String sub = String(PREFIX) + "/+/cmd/+";
        mqtt.subscribe(sub.c_str());
        Serial.printf("[MQTT] abonne a %s\n", sub.c_str());
      } else {
        Serial.printf("echec (code %d)\n", mqtt.state());
      }
    }
    return;
  }

  mqtt.loop();
}

// ============================================================
//  BOUTON : AUTO <-> MANUEL pour les 2 reservoirs
// ============================================================
void lireBouton() {
  int etat = digitalRead(PIN_BTN);
  if (etat != dernierEtatBtn && millis() - dernierChangementBtn > 50) {
    dernierChangementBtn = millis();
    dernierEtatBtn = etat;
    if (etat == LOW) {                      // bouton appuye
      bool nouveauManuel = !tanks[0].manuel;
      for (Reservoir &r : tanks) r.manuel = nouveauManuel;
      Serial.printf("[BOUTON] mode -> %s\n", nouveauManuel ? "MANUEL" : "AUTO");
      publierMaintenant = true;
    }
  }
}

// ============================================================
//  SETUP
// ============================================================
void setup() {
  Serial.begin(115200);
  delay(200);
  Serial.println("\n=== Smart Water Tank ===");

  pinMode(PIN_LED_A, OUTPUT);
  pinMode(PIN_LED_B, OUTPUT);
  pinMode(PIN_BTN, INPUT_PULLUP);

  randomSeed(esp_random());

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  dernierEssaiWifi = millis();

  mqtt.setServer(MQTT_HOST, MQTT_PORT);
  mqtt.setCallback(recevoirMessage);
}

// ============================================================
//  LOOP
// ============================================================
void loop() {
  gererReseau();
  lireBouton();

  // Toutes les secondes : simulation + decision + envoi
  if (millis() - dernierTick >= 1000) {
    float dt = (millis() - dernierTick) / 1000.0;
    if (dernierTick == 0) dt = 1.0;
    dernierTick = millis();

    for (Reservoir &r : tanks) {
      simuler(r, dt);
      deciderPompe(r);
      verifierAlertes(r);
      publierEtat(r);

      Serial.printf("[%c] niveau=%5.1f %%  pompe=%s  mode=%s  alerte=%s\n",
                    r.id, r.niveau, r.pompe ? "ON " : "OFF",
                    r.manuel ? "MANUEL" : "AUTO", r.alerte);
    }

    publierMaintenant = false;
  }

  // Apres un ordre : on applique et on renvoie l'etat tout de suite
  if (publierMaintenant) {
    for (Reservoir &r : tanks) { deciderPompe(r); publierEtat(r); }
    publierMaintenant = false;
  }
}
