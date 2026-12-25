const AuditLog = require('../models/AuditLog');

// le journal ne doit jamais bloquer une requete
function audit(req, action, target = '', result = 'ok') {
  AuditLog.create({
    username: req.user ? req.user.username : String((req.body && req.body.username) || '-').slice(0, 30),
    role: req.user && req.user.role,
    action,
    target: String(target).slice(0, 200),
    result,
    ip: req.ip,
  }).catch((e) => console.error('[audit]', e.message));
}

module.exports = audit;
