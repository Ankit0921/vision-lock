import { HttpError } from '../utils/http.js';

export function notFound(req, res) {
  res.status(404).json({ error: 'Not found' });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message, ...err.extra });
  }
  if (err?.name === 'ValidationError') {
    return res.status(400).json({ error: 'Invalid input' });
  }
  console.error('[error]', err);
  return res.status(500).json({ error: 'Internal error' });
}
