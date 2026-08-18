import rateLimit from 'express-rate-limit';

const json = (message) => (req, res) => res.status(429).json({ error: message });

const base = {
  standardHeaders: true,
  legacyHeaders: false,
};

// login / unlock / face identify: the endpoints an attacker would grind
export const authLimiter = rateLimit({
  ...base,
  windowMs: 15 * 60 * 1000,
  limit: 20,
  handler: json('Too many attempts. Wait a few minutes and try again.'),
});

export const registerLimiter = rateLimit({
  ...base,
  windowMs: 60 * 60 * 1000,
  limit: 10,
  handler: json('Too many accounts created from this address.'),
});

// authenticated, cheap writes
export const apiLimiter = rateLimit({
  ...base,
  windowMs: 60 * 1000,
  limit: 120,
  handler: json('Slow down.'),
});
