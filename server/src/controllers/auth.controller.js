import { User } from '../models/User.js';
import { hashPin, verifyPin, isValidPin } from '../services/pin.service.js';
import { issueToken, tokenTtlSeconds } from '../services/token.service.js';
import { requireEmail, requireString } from '../middleware/validate.js';
import { asyncRoute, badRequest, conflict, unauthorized, tooMany } from '../utils/http.js';

const MAX_FAILED = 5;
const LOCK_MINUTES = 15;

export const register = asyncRoute(async (req, res) => {
  const name = requireString(req.body, 'name', { min: 2, max: 60 });
  const email = requireEmail(req.body);
  const pin = requireString(req.body, 'pin', { min: 4, max: 6 });
  if (!isValidPin(pin)) {
    throw badRequest('PIN must be 4-6 digits and not a repeated or sequential run');
  }

  if (await User.exists({ email })) throw conflict('An account with that email already exists');

  const user = await User.create({ name, email, pinHash: await hashPin(pin) });

  // scope 'setup': enough to enroll a face, not enough to use the app
  res.status(201).json({
    user: user.toPublic(),
    token: issueToken(user, 'setup', 'pin'),
    scope: 'setup',
    expiresIn: tokenTtlSeconds(),
  });
});

export const login = asyncRoute(async (req, res) => {
  const email = requireEmail(req.body);
  const pin = requireString(req.body, 'pin', { min: 4, max: 6 });

  const user = await User.findOne({ email }).select('+pinHash');
  // same shape and cost of failure whether or not the account exists
  if (!user) throw unauthorized('Email or PIN is incorrect');

  if (user.lockedUntil && user.lockedUntil > new Date()) {
    throw tooMany('Too many failed attempts. Try again later.', {
      retryAfterSeconds: Math.ceil((user.lockedUntil - Date.now()) / 1000),
    });
  }

  if (!(await verifyPin(pin, user.pinHash))) {
    user.failedAttempts += 1;
    if (user.failedAttempts >= MAX_FAILED) {
      user.lockedUntil = new Date(Date.now() + LOCK_MINUTES * 60_000);
      user.failedAttempts = 0;
    }
    await user.save();
    throw unauthorized('Email or PIN is incorrect');
  }

  user.failedAttempts = 0;
  user.lockedUntil = null;
  await user.save();

  const enrolled = Boolean(user.faceEnrolledAt);
  res.json({
    user: user.toPublic(),
    token: issueToken(user, enrolled ? 'session' : 'setup', 'pin'),
    scope: enrolled ? 'session' : 'setup',
    expiresIn: tokenTtlSeconds(),
  });
});

export const me = asyncRoute(async (req, res) => {
  res.json({ user: req.user.toPublic(), scope: req.tokenScope, method: req.authMethod });
});

/** Ends every session for this principal, not just the calling one. */
export const logoutAll = asyncRoute(async (req, res) => {
  req.user.tokenVersion += 1;
  await req.user.save();
  res.json({ ok: true });
});
