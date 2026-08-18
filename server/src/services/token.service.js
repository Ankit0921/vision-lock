import jwt from 'jsonwebtoken';
import { randomUUID } from 'node:crypto';
import { config } from '../config.js';

/**
 * scope 'setup'   -> may enroll a face and read own profile, nothing else
 * scope 'session' -> fully unlocked application session
 */
export function issueToken(user, scope = 'session', method = 'pin') {
  return jwt.sign(
    { sub: user._id, scope, method, v: user.tokenVersion },
    config.jwtSecret,
    { expiresIn: `${config.jwtTtlMinutes}m`, jwtid: randomUUID(), algorithm: 'HS256' },
  );
}

export function verifyToken(token) {
  return jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
}

export const tokenTtlSeconds = () => config.jwtTtlMinutes * 60;
