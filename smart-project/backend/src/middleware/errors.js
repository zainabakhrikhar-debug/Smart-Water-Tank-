const httpError = (status, message) => Object.assign(new Error(message), { status });

const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

const notFound = (req, res, next) => next(httpError(404, 'Route introuvable'));

// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let status = err.status || 500;
  let message = err.message;
  if (err.code === 11000) {
    status = 409;
    message = 'Cet element existe deja';
  } else if (err.name === 'ValidationError' || err.name === 'CastError') {
    status = 400;
    message = 'Donnees invalides';
  } else if (!err.status) {
    console.error(err);
    message = 'Erreur du serveur';
  }
  res.status(status).json({ error: message });
}

module.exports = { httpError, asyncHandler, notFound, errorHandler };
