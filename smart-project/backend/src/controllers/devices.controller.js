const Device = require('../models/Device');
const Tank = require('../models/Tank');
const audit = require('../services/audit');
const { httpError } = require('../middleware/errors');

async function list(req, res) {
  res.json(await Device.find().sort({ name: 1 }));
}

async function create(req, res) {
  const device = await Device.create(req.body);
  audit(req, 'ESP32_CREE', device.deviceId);
  res.status(201).json(device);
}

async function update(req, res) {
  const device = await Device.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  if (!device) throw httpError(404, 'ESP32 introuvable');
  audit(req, 'ESP32_MODIFIE', device.deviceId);
  res.json(device);
}

async function remove(req, res) {
  if (await Tank.exists({ device: req.params.id })) throw httpError(409, 'Cet ESP32 a encore des reservoirs');
  const device = await Device.findByIdAndDelete(req.params.id);
  if (!device) throw httpError(404, 'ESP32 introuvable');
  audit(req, 'ESP32_SUPPRIME', device.deviceId);
  res.status(204).end();
}

module.exports = { list, create, update, remove };
