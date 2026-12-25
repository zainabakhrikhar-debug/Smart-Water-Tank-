const Tank = require('../models/Tank');
const Device = require('../models/Device');
const User = require('../models/User');
const Cycle = require('../models/Cycle');
const Command = require('../models/Command');
const Measure = require('../models/Measure');
const Alert = require('../models/Alert');
const audit = require('../services/audit');
const autonomy = require('../services/autonomy');
const mqttClient = require('../mqtt/client');
const { httpError } = require('../middleware/errors');
const { tankFilter } = require('../middleware/tankAccess');

const view = (tank, user) => ({
  id: tank._id,
  code: tank.code,
  name: tank.name,
  zone: tank.zone,
  capacityLiters: tank.capacityLiters,
  thresholds: tank.thresholds,
  state: tank.state && tank.state.time ? tank.state : null,
  device: tank.device && {
    id: tank.device._id, deviceId: tank.device.deviceId, name: tank.device.name,
    online: tank.device.online, lastSeen: tank.device.lastSeen,
  },
  autonomy: autonomy.getAutonomy(tank),
  users: user.role === 'ADMIN' ? tank.users : undefined,
});

function checkThresholds({ alertLow, pumpOn, pumpOff, alertHigh }) {
  if (!(alertLow < pumpOn && pumpOn < pumpOff && pumpOff < alertHigh)) {
    throw httpError(400, 'Seuils : il faut alerte basse < pompe ON < pompe OFF < alerte haute');
  }
}

async function checkRefs({ device, users }) {
  if (device && !(await Device.exists({ _id: device }))) throw httpError(400, 'ESP32 inconnu');
  if (users && (await User.countDocuments({ _id: { $in: users } })) !== new Set(users).size) {
    throw httpError(400, 'Utilisateur inconnu');
  }
}

async function list(req, res) {
  const tanks = await Tank.find(tankFilter(req.user)).populate('device').sort({ code: 1 });
  res.json(tanks.map((t) => view(t, req.user)));
}

const get = (req, res) => res.json(view(req.tank, req.user));

async function create(req, res) {
  await checkRefs(req.body);
  const tank = new Tank(req.body);
  checkThresholds(tank.thresholds);
  await tank.save();
  await tank.populate('device');
  mqttClient.publishConfig(tank);
  audit(req, 'RESERVOIR_CREE', tank.name);
  res.status(201).json(view(tank, req.user));
}

async function update(req, res) {
  await checkRefs(req.body);
  const { thresholds, ...fields } = req.body;
  const tank = req.tank;
  // $set champ par champ : l'etat recu de l'ESP32 n'est pas ecrase
  const set = { ...fields };
  if (thresholds) {
    checkThresholds({ ...tank.thresholds.toObject(), ...thresholds });
    for (const [k, v] of Object.entries(thresholds)) set[`thresholds.${k}`] = v;
  }
  const updated = await Tank.findByIdAndUpdate(tank._id, { $set: set }, { new: true, runValidators: true }).populate('device');
  if (thresholds) mqttClient.publishConfig(updated);
  audit(req, 'RESERVOIR_MODIFIE', `${updated.name} : ${Object.keys(req.body).join(', ')}`);
  res.json(view(updated, req.user));
}

async function remove(req, res) {
  const id = req.tank._id;
  await req.tank.deleteOne();
  await Promise.all([
    Cycle.deleteMany({ tank: id }),
    Command.deleteMany({ tank: id }),
    Alert.deleteMany({ tank: id }),
    Measure.deleteMany({ 'meta.tank': id }),
  ]);
  autonomy.forget(id);
  audit(req, 'RESERVOIR_SUPPRIME', req.tank.name);
  res.status(204).end();
}

async function sendCommand(req, res) {
  const tank = req.tank;
  const { type, value } = req.body;
  const allowed = type === 'mode' ? ['auto', 'manual'] : ['on', 'off'];
  if (!allowed.includes(value)) throw httpError(400, 'Valeur de commande invalide');
  if (!mqttClient.isConnected()) throw httpError(503, 'Broker MQTT non connecte');
  if (!tank.device.online) throw httpError(503, 'ESP32 hors ligne : commande impossible');
  if (type === 'pump' && tank.state.mode !== 'manual') throw httpError(409, "Passez d'abord en mode manuel");

  const command = await Command.create({
    tank: tank._id, user: req.user._id, username: req.user.username, type, value,
  });
  mqttClient.publishCommand(tank, type, value);
  audit(req, 'COMMANDE', `${tank.name} : ${type} ${value}`);
  res.status(202).json(command);
}

module.exports = { list, get, create, update, remove, sendCommand };
