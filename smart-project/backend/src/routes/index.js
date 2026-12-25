const express = require('express');
const rateLimit = require('express-rate-limit');
const { asyncHandler: h } = require('../middleware/errors');
const { authenticate, requireRole } = require('../middleware/auth');
const { loadTank } = require('../middleware/tankAccess');
const v = require('../middleware/validate');
const auth = require('../controllers/auth.controller');
const users = require('../controllers/users.controller');
const devices = require('../controllers/devices.controller');
const tanks = require('../controllers/tanks.controller');
const history = require('../controllers/history.controller');

const router = express.Router();
const admin = requireRole('ADMIN');
router.param('id', v.idParam);

const loginLimit = rateLimit({
  windowMs: 10 * 60 * 1000,
  limit: 20,
  skipSuccessfulRequests: true,
  message: { error: 'Trop de tentatives, attendez 10 minutes' },
});

const username = v.text(3, 20, /^[a-zA-Z0-9_.-]+$/);
// bcrypt ne lit que les 72 premiers octets
const password = (s) => typeof s === 'string' && s.length >= 8 && Buffer.byteLength(s) <= 72;
const role = v.oneOf('ADMIN', 'USER');
const percent = v.number(0, 100);
const tankRules = {
  code: v.text(1, 5, /^[A-Za-z0-9]+$/),
  name: v.text(1, 40),
  zone: v.text(0, 40),
  capacityLiters: v.number(1, 1000000),
  device: v.objectId,
  users: v.listOf(v.objectId),
  thresholds: v.object({ pumpOn: percent, pumpOff: percent, alertLow: percent, alertHigh: percent }),
};

router.get('/health', (req, res) => res.json({ ok: true }));
router.post('/auth/login', loginLimit, v.body({ username: v.text(1, 30), password: v.text(1, 72) }), h(auth.login));

// tout ce qui suit demande un token
router.use(authenticate);
router.get('/auth/me', auth.me);
router.patch('/auth/preferences', v.body({ theme: v.oneOf('clair', 'sombre'), refreshSeconds: v.number(1, 60) }, 'all'), h(auth.updatePreferences));

router.get('/users', admin, h(users.list));
router.post('/users', admin, v.body({ username, password, role }), h(users.create));
router.patch('/users/:id', admin, v.body({ password, role }, 'all'), h(users.update));
router.delete('/users/:id', admin, h(users.remove));

const deviceRules = { deviceId: v.text(3, 40, /^[a-zA-Z0-9_-]+$/), name: v.text(1, 40), location: v.text(0, 60) };
router.get('/devices', admin, h(devices.list));
router.post('/devices', admin, v.body(deviceRules, ['location']), h(devices.create));
router.patch('/devices/:id', admin, v.body(deviceRules, 'all'), h(devices.update));
router.delete('/devices/:id', admin, h(devices.remove));

router.get('/tanks', h(tanks.list));
router.post('/tanks', admin, v.body(tankRules, ['zone', 'capacityLiters', 'users', 'thresholds']), h(tanks.create));
router.get('/tanks/:id', loadTank, tanks.get);
router.patch('/tanks/:id', admin, v.body(tankRules, 'all'), loadTank, h(tanks.update));
router.delete('/tanks/:id', admin, loadTank, h(tanks.remove));
router.post('/tanks/:id/commands', v.body({ type: v.oneOf('mode', 'pump'), value: v.text(1, 10) }), loadTank, h(tanks.sendCommand));

router.get('/tanks/:id/measures', loadTank, h(history.measures));
router.get('/tanks/:id/stats', loadTank, h(history.stats));
router.get('/tanks/:id/cycles', loadTank, h(history.cycles));

router.get('/alerts', h(history.alerts));
router.patch('/alerts/:id/ack', h(history.acknowledge));
router.get('/commands', h(history.commands));
router.get('/audit', admin, h(history.auditLog));

module.exports = router;
