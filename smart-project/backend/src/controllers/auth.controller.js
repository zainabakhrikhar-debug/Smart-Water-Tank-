const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const audit = require('../services/audit');
const { httpError } = require('../middleware/errors');

const publicUser = (u) => ({ id: u._id, username: u.username, role: u.role, preferences: u.preferences });
const FAKE_HASH = bcrypt.hashSync('compte-inexistant', 10);

async function login(req, res) {
  const { username, password } = req.body;
  const user = await User.findOne({ username: username.toLowerCase() }).select('+passwordHash');
  // on compare toujours, pour ne pas reveler si le compte existe
  const ok = await bcrypt.compare(password, user ? user.passwordHash : FAKE_HASH);
  if (!user || !ok) {
    audit(req, 'CONNEXION', username, 'refuse');
    throw httpError(401, 'Identifiant ou mot de passe incorrect');
  }
  req.user = user;
  audit(req, 'CONNEXION');
  const token = jwt.sign({ role: user.role }, env.jwtSecret, {
    subject: String(user._id),
    expiresIn: env.jwtExpiresIn,
  });
  res.json({ token, user: publicUser(user) });
}

const me = (req, res) => res.json(publicUser(req.user));

async function updatePreferences(req, res) {
  Object.assign(req.user.preferences, req.body);
  await req.user.save();
  res.json(publicUser(req.user));
}

module.exports = { login, me, updatePreferences };
