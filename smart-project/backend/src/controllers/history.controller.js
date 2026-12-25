const Tank = require('../models/Tank');
const Measure = require('../models/Measure');
const Cycle = require('../models/Cycle');
const Alert = require('../models/Alert');
const Command = require('../models/Command');
const AuditLog = require('../models/AuditLog');
const audit = require('../services/audit');
const { httpError } = require('../middleware/errors');
const { tankFilter } = require('../middleware/tankAccess');

const MAX_POINTS = 300;

// periode demandee (?from=...&to=...), derniere heure par defaut
function period(query) {
  const to = query.to ? new Date(String(query.to)) : new Date();
  const from = query.from ? new Date(String(query.from)) : new Date(to.getTime() - 3600 * 1000);
  if (Number.isNaN(from.getTime()) || Number.isNaN(to.getTime()) || from >= to) throw httpError(400, 'Periode invalide');
  return { from, to };
}

const between = ({ from, to }) => ({ $gte: from, $lte: to });
const limitOf = (query) => Math.min(Math.max(parseInt(query.limit, 10) || 100, 1), 500);

// courbe : une moyenne par intervalle, pour ne jamais envoyer trop de points
async function measures(req, res) {
  const p = period(req.query);
  const binSize = Math.max(1, Math.ceil((p.to - p.from) / 1000 / MAX_POINTS));
  const points = await Measure.aggregate([
    { $match: { 'meta.tank': req.tank._id, time: between(p) } },
    {
      $group: {
        _id: { $dateTrunc: { date: '$time', unit: 'second', binSize } },
        level: { $avg: '$level' },
        pump: { $max: '$pump' },
      },
    },
    { $sort: { _id: 1 } },
    { $project: { _id: 0, time: '$_id', level: { $round: ['$level', 1] }, pump: 1 } },
  ]);
  res.json({ ...p, intervalSeconds: binSize, points });
}

async function stats(req, res) {
  const p = period(req.query);
  const t = req.tank.thresholds;
  const match = { $match: { 'meta.tank': req.tank._id, time: between(p) } };
  const [summary, levels, cycles] = await Promise.all([
    Measure.aggregate([
      match,
      {
        $group: {
          _id: null,
          count: { $sum: 1 },
          avg: { $avg: '$level' },
          min: { $min: '$level' },
          max: { $max: '$level' },
          pumpOnRatio: { $avg: { $cond: ['$pump', 1, 0] } },
        },
      },
      { $project: { _id: 0, count: 1, min: 1, max: 1, avg: { $round: ['$avg', 1] }, pumpOnRatio: { $round: ['$pumpOnRatio', 3] } } },
    ]),
    // repartition des mesures selon les seuils du reservoir
    Measure.aggregate([
      match,
      {
        $bucket: {
          groupBy: '$level',
          boundaries: [0, t.alertLow, t.pumpOn, t.pumpOff, t.alertHigh, 100.01],
          default: 'autre',
          output: { count: { $sum: 1 } },
        },
      },
    ]),
    Cycle.aggregate([
      { $match: { tank: req.tank._id, start: between(p), end: { $ne: null } } },
      { $group: { _id: null, count: { $sum: 1 }, avgDurationS: { $avg: '$durationS' }, totalS: { $sum: '$durationS' } } },
      { $project: { _id: 0, count: 1, totalS: 1, avgDurationS: { $round: ['$avgDurationS', 0] } } },
    ]),
  ]);
  res.json({
    ...p,
    measures: summary[0] || { count: 0 },
    levels: levels.map((l) => ({ from: l._id, count: l.count })),
    cycles: cycles[0] || { count: 0 },
  });
}

async function cycles(req, res) {
  const p = period(req.query);
  res.json(await Cycle.find({ tank: req.tank._id, start: between(p) }).sort({ start: -1 }).limit(limitOf(req.query)));
}

// alertes des reservoirs autorises, et des ESP32 de ces reservoirs
async function alertFilter(user) {
  const tanks = await Tank.find(tankFilter(user)).select('device');
  return { $or: [{ tank: { $in: tanks.map((t) => t._id) } }, { device: { $in: tanks.map((t) => t.device) } }] };
}

async function alerts(req, res) {
  const filter = await alertFilter(req.user);
  if (req.query.from || req.query.to) filter.createdAt = between(period(req.query));
  res.json(await Alert.find(filter).sort({ createdAt: -1 }).limit(limitOf(req.query)));
}

async function acknowledge(req, res) {
  const alert = await Alert.findOneAndUpdate(
    { _id: req.params.id, ...(await alertFilter(req.user)) },
    { acknowledged: true, acknowledgedBy: req.user.username, acknowledgedAt: new Date() },
    { new: true }
  );
  if (!alert) throw httpError(404, 'Alerte introuvable');
  audit(req, 'ALERTE_ACQUITTEE', alert.message);
  res.json(alert);
}

// un USER ne voit que ses propres commandes
async function commands(req, res) {
  const filter = req.user.role === 'ADMIN' ? {} : { user: req.user._id };
  res.json(await Command.find(filter).populate('tank', 'name code').sort({ createdAt: -1 }).limit(limitOf(req.query)));
}

async function auditLog(req, res) {
  const filter = {};
  if (typeof req.query.action === 'string' && req.query.action) filter.action = req.query.action;
  if (req.query.from || req.query.to) filter.createdAt = between(period(req.query));
  res.json(await AuditLog.find(filter).sort({ createdAt: -1 }).limit(limitOf(req.query)));
}

module.exports = { measures, stats, cycles, alerts, acknowledge, commands, auditLog };
