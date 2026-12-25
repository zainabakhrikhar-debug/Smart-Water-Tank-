const Device = require('../models/Device');
const Tank = require('../models/Tank');
const Measure = require('../models/Measure');
const Cycle = require('../models/Cycle');
const Alert = require('../models/Alert');
const Command = require('../models/Command');
const autonomy = require('./autonomy');

const OFFLINE_AFTER_MS = 10000;

// verifie un message recu de l'ESP32, renvoie null s'il est invalide
function parseTelemetry(text) {
  let d;
  try {
    d = JSON.parse(text);
  } catch {
    return null;
  }
  if (!d || typeof d !== 'object') return null;
  const time = new Date(d.timestamp);
  const ok =
    typeof d.deviceId === 'string' && d.deviceId.length <= 40 &&
    typeof d.tank === 'string' && /^[A-Z0-9]{1,5}$/.test(d.tank) &&
    ['real', 'simulated'].includes(d.source) &&
    typeof d.level === 'number' && d.level >= 0 && d.level <= 100 &&
    typeof d.pump === 'boolean' &&
    ['auto', 'manual'].includes(d.mode) &&
    ['none', 'low', 'high'].includes(d.alert) &&
    !Number.isNaN(time.getTime());
  if (!ok) return null;
  // horloge de la carte fausse de plus d'une minute : on prend l'heure du serveur
  const now = new Date();
  d.time = Math.abs(now - time) > 60000 ? now : time;
  d.rssi = typeof d.rssi === 'number' ? d.rssi : undefined;
  return d;
}

async function setOnline(device, online) {
  if (device.online === online) return;
  const before = await Device.findOneAndUpdate(
    { _id: device._id, online: !online },
    { online }
  );
  if (before && !online) {
    await Alert.create({
      type: 'offline',
      device: device._id,
      message: `${device.name} est hors ligne`,
    });
  }
}

async function handleTelemetry(text) {
  const d = parseTelemetry(text);
  if (!d) return console.warn('[MQTT] mesure invalide ignoree');

  const device = await Device.findOneAndUpdate({ deviceId: d.deviceId }, { lastSeen: new Date() });
  if (!device) return console.warn('[MQTT] ESP32 non enregistre : ' + d.deviceId);
  await setOnline(device, true);

  const state = {
    level: d.level, pump: d.pump, mode: d.mode, alert: d.alert,
    source: d.source, rssi: d.rssi, time: d.time,
  };
  // on recupere l'ancien etat pour detecter les changements
  const tank = await Tank.findOneAndUpdate({ device: device._id, code: d.tank }, { state });
  if (!tank) return;
  const old = tank.state || {};

  autonomy.addMeasure(tank._id, d);
  await Measure.create({
    time: d.time,
    meta: { tank: tank._id, deviceId: d.deviceId, source: d.source },
    level: d.level, pump: d.pump, mode: d.mode, alert: d.alert, rssi: d.rssi,
  });

  if (d.pump && old.pump === false) {
    await Cycle.create({ tank: tank._id, start: d.time, levelStart: d.level, mode: d.mode });
  } else if (!d.pump && old.pump === true) {
    const cycle = await Cycle.findOne({ tank: tank._id, end: null }).sort({ start: -1 });
    if (cycle) {
      cycle.end = d.time;
      cycle.levelEnd = d.level;
      cycle.durationS = Math.round((d.time - cycle.start) / 1000);
      await cycle.save();
    }
  }

  if (d.alert !== 'none' && d.alert !== old.alert) {
    await Alert.create({
      type: d.alert,
      tank: tank._id,
      level: d.level,
      message: `${tank.name} presque ${d.alert === 'low' ? 'vide' : 'plein'} (${d.level.toFixed(0)} %)`,
    });
  }

  // une commande est confirmee quand l'ESP32 renvoie l'etat demande
  await Command.updateMany(
    {
      tank: tank._id,
      status: 'sent',
      createdAt: { $gt: new Date(Date.now() - 30000) },
      $or: [
        { type: 'mode', value: d.mode },
        { type: 'pump', value: d.pump ? 'on' : 'off' },
      ],
    },
    { status: 'confirmed', confirmedAt: new Date() }
  );
}

async function handleStatus(text) {
  let d;
  try {
    d = JSON.parse(text);
  } catch {
    return;
  }
  if (!d || typeof d.deviceId !== 'string' || d.status !== 'offline') return;
  const device = await Device.findOne({ deviceId: d.deviceId });
  if (device) await setOnline(device, false);
}

// heartbeat : aucune mesure depuis 10 s = hors ligne
async function checkOffline() {
  const limit = new Date(Date.now() - OFFLINE_AFTER_MS);
  const silent = await Device.find({ online: true, lastSeen: { $lt: limit } });
  for (const device of silent) await setOnline(device, false);
}

module.exports = { handleTelemetry, handleStatus, checkOffline, parseTelemetry };
