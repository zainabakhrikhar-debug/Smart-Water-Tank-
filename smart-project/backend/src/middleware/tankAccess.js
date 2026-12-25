const Tank = require('../models/Tank');
const audit = require('../services/audit');
const { asyncHandler, httpError } = require('./errors');

// un USER n'accede qu'aux reservoirs qui lui sont attribues
const loadTank = asyncHandler(async (req, res, next) => {
  const tank = await Tank.findById(req.params.id).populate('device');
  if (!tank) throw httpError(404, 'Reservoir introuvable');
  if (req.user.role !== 'ADMIN' && !tank.users.some((id) => id.equals(req.user._id))) {
    audit(req, 'ACCES_INTERDIT', `${req.method} ${req.originalUrl}`, 'refuse');
    throw httpError(403, 'Acces interdit : reservoir non autorise');
  }
  req.tank = tank;
  next();
});

const tankFilter = (user) => (user.role === 'ADMIN' ? {} : { users: user._id });

module.exports = { loadTank, tankFilter };
