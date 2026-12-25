const { isValidObjectId } = require('mongoose');
const { httpError } = require('./errors');

// regles de validation des champs recus
const text = (min, max, regex) => (v) =>
  typeof v === 'string' && v.trim().length >= min && v.trim().length <= max && (!regex || regex.test(v.trim()));
const number = (min, max) => (v) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;
const oneOf = (...values) => (v) => values.includes(v);
const objectId = (v) => typeof v === 'string' && isValidObjectId(v);
const listOf = (rule) => (v) => Array.isArray(v) && v.length <= 200 && v.every(rule);
const object = (rules) => (v) =>
  v !== null && typeof v === 'object' && !Array.isArray(v) &&
  Object.keys(v).length > 0 && Object.keys(v).every((k) => rules[k] && rules[k](v[k]));

// ne garde que les champs prevus. "optional" : champs qui peuvent manquer
const body = (rules, optional = []) => (req, res, next) => {
  const input = req.body && typeof req.body === 'object' ? req.body : {};
  const clean = {};
  for (const [name, rule] of Object.entries(rules)) {
    if (input[name] === undefined) {
      if (optional === 'all' || optional.includes(name)) continue;
      return next(httpError(400, `Champ manquant : ${name}`));
    }
    if (!rule(input[name])) return next(httpError(400, `Champ invalide : ${name}`));
    clean[name] = typeof input[name] === 'string' && name !== 'password' ? input[name].trim() : input[name];
  }
  if (!Object.keys(clean).length) return next(httpError(400, 'Aucun champ a modifier'));
  req.body = clean;
  next();
};

const idParam = (req, res, next, id) => next(isValidObjectId(id) ? undefined : httpError(400, 'Identifiant invalide'));

module.exports = { text, number, oneOf, objectId, listOf, object, body, idParam };
