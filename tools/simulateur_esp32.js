/*
 * SIMULATEUR D'ESP32 (pour tester Node-RED sans la carte)
 * Fait exactement comme le vrai ESP32 : mêmes topics, même JSON, Last Will.
 *
 * Installation (une seule fois) :  npm install mqtt
 * Lancement :                      node simulateur_esp32.js
 * Arrêt brutal (test hors ligne) : fermer le terminal ou Ctrl+C
 */
const mqtt = require('mqtt');

const PREFIX = 'idai/zainab/tank';          // <-- même préfixe que l'ESP32 et Node-RED
const BROKER = 'mqtt://broker.hivemq.com:1883';

const client = mqtt.connect(BROKER, {
  keepalive: 15,
  will: { topic: PREFIX + '/status', payload: 'offline', qos: 1, retain: true }
});

const tanks = {
  A: { level: 70, pump: false, manual: false, conso: 0.5, debit: 2.0 },
  B: { level: 45, pump: false, manual: false, conso: 0.35, debit: 1.6 }
};

client.on('connect', () => {
  console.log('Connecté au broker');
  client.publish(PREFIX + '/status', 'online', { qos: 1, retain: true });
  client.subscribe(PREFIX + '/+/cmd/+');
});

client.on('message', (topic, msg) => {
  const parts = topic.split('/');            // .../A/cmd/mode
  const id = parts[parts.length - 3], kind = parts[parts.length - 1];
  const t = tanks[id]; if (!t) return;
  const v = msg.toString().trim().toLowerCase();
  if (kind === 'mode') t.manual = (v === 'manual' || v === 'manuel');
  if (kind === 'pump' && t.manual) t.pump = (v === 'on');
  console.log('Ordre reçu :', topic, v);
});

setInterval(() => {
  for (const id of ['A', 'B']) {
    const t = tanks[id];
    t.level -= t.conso * (0.8 + Math.random() * 0.4);
    if (t.pump) t.level += t.debit;
    t.level = Math.max(0, Math.min(100, t.level));
    if (!t.manual) { if (t.level <= 20) t.pump = true; else if (t.level >= 90) t.pump = false; }
    if (t.level >= 100) t.pump = false;
    const alert = t.level < 15 ? 'low' : t.level > 95 ? 'high' : 'none';
    const json = { tank: id, level: +t.level.toFixed(1), pump: t.pump ? 1 : 0,
                   mode: t.manual ? 'manual' : 'auto', alert, rssi: -60 };
    client.publish(`${PREFIX}/${id}/state`, JSON.stringify(json));
    console.log(id, json.level + ' %', 'pompe', json.pump ? 'ON ' : 'OFF', json.mode, json.alert);
  }
}, 1000);
