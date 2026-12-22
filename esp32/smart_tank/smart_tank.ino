#include <WiFi.h>
#include <PubSubClient.h>

// wifi et broker
const char* WIFI_SSID = "NOM_DU_WIFI";
const char* WIFI_PASS = "MOT_DE_PASSE_WIFI";

const char* MQTT_HOST = "broker.hivemq.com";
const int   MQTT_PORT = 1883;

const char* PREFIX = "idai/zainab/tank";

// broches
const int PIN_LED_A = 25;
const int PIN_LED_B = 26;
const int PIN_BTN   = 4;

// seuils en %
const float SEUIL_POMPE_ON  = 20.0;
const float SEUIL_POMPE_OFF = 90.0;
const float ALERTE_BAS      = 15.0;
const float ALERTE_HAUT     = 95.0;

struct Reservoir {
  char  id;
  int   pinLed;
  float niveau;
  bool  pompe;
  bool  manuel;
  float conso;
  float debitPompe;
  const char* alerte;
};

// niveau de depart, consommation et debit de chaque reservoir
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

// hysteresis : ON a 20, OFF a 90
void deciderPompe(Reservoir &r) {
  if (!r.manuel) {
    if (r.niveau <= SEUIL_POMPE_ON)       r.pompe = true;
    else if (r.niveau >= SEUIL_POMPE_OFF) r.pompe = false;
  }

  // securite anti-debordement
  if (r.niveau >= 100.0) r.pompe = false;

  digitalWrite(r.pinLed, r.pompe ? HIGH : LOW);
}

void verifierAlertes(Reservoir &r) {
  if (r.niveau < ALERTE_BAS)       r.alerte = "low";
  else if (r.niveau > ALERTE_HAUT) r.alerte = "high";
  else                             r.alerte = "none";
}

// envoi du JSON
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

// ordres recus : auto/manual et on/off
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

    if (t == base + "pump" && r.manuel) {
      if (msg == "on")       r.pompe = true;
      else if (msg == "off") r.pompe = false;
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
      String statusTopic = String(PREFIX) + "/status";
      // last will : offline
      if (mqtt.connect(clientId.c_str(), statusTopic.c_str(), 1, true, "offline")) {
        Serial.println("OK");
        mqtt.publish(statusTopic.c_str(), "online", true);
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

  randomSeed(esp_random());

  WiFi.mode(WIFI_STA);
  WiFi.begin(WIFI_SSID, WIFI_PASS);
  dernierEssaiWifi = millis();

  mqtt.setServer(MQTT_HOST, MQTT_PORT);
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

  if (publierMaintenant) {
    for (Reservoir &r : tanks) { deciderPompe(r); publierEtat(r); }
    publierMaintenant = false;
  }
}
