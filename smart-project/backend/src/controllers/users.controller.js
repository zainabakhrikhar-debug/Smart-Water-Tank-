const bcrypt = require('bcrypt');
const User = require('../models/User');
const Tank = require('../models/Tank');
const audit = require('../services/audit');
const { httpError } = require('../middleware/errors');

const view = (u) => ({ id: u._id, username: u.username, role: u.role, createdAt: u.createdAt });

async function list(req, res) {
  res.json((await User.find().sort({ username: 1 })).map(view));
}

async function create(req, res) {
  const { username, password, role } = req.body;
  const user = await User.create({ username, role, passwordHash: await bcrypt.hash(password, 10) });
  audit(req, 'UTILISATEUR_CREE', `${user.username} (${user.role})`);
  res.status(201).json(view(user));
}

async function update(req, res) {
  const user = await User.findById(req.params.id);
  if (!user) throw httpError(404, 'Utilisateur introuvable');
  if (req.body.role === 'USER' && user.role === 'ADMIN') await keepOneAdmin();
  if (req.body.role) user.role = req.body.role;
  if (req.body.password) user.passwordHash = await bcrypt.hash(req.body.password, 10);
  await user.save();
  audit(req, 'UTILISATEUR_MODIFIE', `${user.username} : ${Object.keys(req.body).join(', ')}`);
  res.json(view(user));
}

async function remove(req, res) {
  const user = await User.findById(req.params.id);
  if (!user) throw httpError(404, 'Utilisateur introuvable');
  if (user._id.equals(req.user._id)) throw httpError(400, 'Vous ne pouvez pas supprimer votre compte');
  if (user.role === 'ADMIN') await keepOneAdmin();
  await user.deleteOne();
  await Tank.updateMany({ users: user._id }, { $pull: { users: user._id } });
  audit(req, 'UTILISATEUR_SUPPRIME', user.username);
  res.status(204).end();
}

async function keepOneAdmin() {
  if ((await User.countDocuments({ role: 'ADMIN' })) <= 1) throw httpError(400, 'Il faut garder au moins un ADMIN');
}

module.exports = { list, create, update, remove };
