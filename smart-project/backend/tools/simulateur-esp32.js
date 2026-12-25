// Remplace la carte pour tester sans ESP32. A arreter quand la vraie carte est branchee.
// Utilise MQTT_URL et MQTT_PREFIX de backend/.env, avec SIM_MQTT_USERNAME / SIM_MQTT_PASSWORD s'ils existent.
const mqtt = require('mqtt');
const env = require('../src/config/env');

const deviceId = process.env.DEVICE_ID || 'esp32-01';
const speed = Number(process.env.SIM_SPEED) || 1;
const topic = (name) => `${env.mqttPrefix}/${name}`;
const tanks = [
  { tank: 'A', level: 70, drain: 0.5, flow: 2.0 },
  { tank: 'B', level: 45, drain: 0.35, flow: 1.6 },
].map((t) => ({ ...t, pump: false, mode: 'auto', cfg: { pumpOn: 20, pumpOff: 90, alertLow: 15, alertHigh: 95 } }));

const client = mqtt.connect(env.mqttUrl, {
  username: process.env.SIM_MQTT_USERNAME || env.mqttUsername,
  password: process.env.SIM_MQTT_PASSWORD || env.mqttPassword,
  will: { topic: topic('status'), payload: JSON.stringify({ deviceId, status: 'offline' }), qos: 1, retain: true },
});

client.on('connect', () => {
  console.log('Simulateur connecte');
  client.publish(topic('status'), JSON.stringify({ deviceId, status: 'online' }), { qos: 1, retain: true });
  client.subscribe([topic('commands'), topic('config/+')]);
});
client.on('error', (e) => console.error(e.message));

client.on('message', (t, payload) => {
  const m = JSON.parse(payload.toString());
  const tank = tanks.find((x) => x.tank === m.tank);
  if (!tank) return;
  if (t.startsWith(topic('config/'))) tank.cfg = m;
  if (m.mode) tank.mode = m.mode;
  if (m.pump && tank.mode === 'manual') tank.pump = m.pump === 'on';
});

setInterval(() => {
  for (const t of tanks) {
    t.level += ((t.pump ? t.flow : 0) - t.drain * (0.8 + Math.random() * 0.4)) * speed;
    t.level = Math.min(100, Math.max(0, t.level));
    if (t.mode === 'auto') {
      if (t.level <= t.cfg.pumpOn) t.pump = true;
      else if (t.level >= t.cfg.pumpOff) t.pump = false;
    }
    if (t.level >= 100) t.pump = false;
    const alert = t.level < t.cfg.alertLow ? 'low' : t.level > t.cfg.alertHigh ? 'high' : 'none';
    client.publish(topic('telemetry'), JSON.stringify({
      deviceId, timestamp: new Date().toISOString(), source: 'simulated',
      tank: t.tank, level: Number(t.level.toFixed(1)), pump: t.pump, mode: t.mode, alert, rssi: -50,
    }));
  }
}, 1000);
