const mqtt = require('mqtt');
const env = require('../config/env');
const Tank = require('../models/Tank');
const { handleTelemetry, handleStatus } = require('../services/telemetry');

const TOPICS = {
  telemetry: `${env.mqttPrefix}/telemetry`,
  status: `${env.mqttPrefix}/status`,
  commands: `${env.mqttPrefix}/commands`,
  config: `${env.mqttPrefix}/config`,
};

let client = null;
let queue = Promise.resolve();

function start() {
  client = mqtt.connect(env.mqttUrl, {
    username: env.mqttUsername,
    password: env.mqttPassword,
    clientId: 'backend-' + Math.random().toString(16).slice(2, 10),
    reconnectPeriod: 5000,
  });

  client.on('connect', async () => {
    console.log('[MQTT] connecte au broker');
    client.subscribe([TOPICS.telemetry, TOPICS.status], { qos: 1 });
    try {
      for (const tank of await Tank.find()) publishConfig(tank);
    } catch (e) {
      console.error('[MQTT]', e.message);
    }
  });
  client.on('error', (e) => console.error('[MQTT]', e.message));

  // les messages sont traites l'un apres l'autre pour garder leur ordre
  client.on('message', (topic, payload) => {
    const text = payload.toString().slice(0, 1000);
    const handler = topic === TOPICS.telemetry ? handleTelemetry : handleStatus;
    queue = queue.then(() => handler(text)).catch((e) => console.error('[MQTT]', e.message));
  });
}

const isConnected = () => Boolean(client && client.connected);

function publishCommand(tank, type, value) {
  client.publish(TOPICS.commands, JSON.stringify({ tank: tank.code, [type]: value }), { qos: 1 });
}

// seuils gardes par le broker (retain) : l'ESP32 les recoit a chaque connexion
function publishConfig(tank) {
  if (!isConnected()) return;
  const { pumpOn, pumpOff, alertLow, alertHigh } = tank.thresholds;
  client.publish(
    `${TOPICS.config}/${tank.code}`,
    JSON.stringify({ tank: tank.code, pumpOn, pumpOff, alertLow, alertHigh }),
    { qos: 1, retain: true }
  );
}

const stop = () => client && client.end(true);

module.exports = { start, stop, isConnected, publishCommand, publishConfig };
