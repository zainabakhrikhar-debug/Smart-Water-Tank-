const jwt = require('jsonwebtoken');
const env = require('../config/env');
const User = require('../models/User');
const audit = require('../services/audit');
const { asyncHandler, httpError } = require('./errors');

// verifie le token, puis relit l'utilisateur : un compte supprime perd l'acces tout de suite
const authenticate = asyncHandler(async (req, res, next) => {
  const [type, token] = (req.headers.authorization || '').split(' ');
  if (type !== 'Bearer' || !token) throw httpError(401, 'Connexion requise');
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret, { algorithms: ['HS256'] });
  } catch {
    throw httpError(401, 'Token invalide ou expire');
  }
  req.user = await User.findById(payload.sub);
  if (!req.user) throw httpError(401, 'Compte supprime');
  next();
});

const requireRole = (role) => (req, res, next) => {
  if (req.user.role === role) return next();
  audit(req, 'ACCES_INTERDIT', `${req.method} ${req.originalUrl}`, 'refuse');
  next(httpError(403, `Acces interdit : role ${role} requis`));
};

module.exports = { authenticate, requireRole };
