import { randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const scrypt = promisify(scryptCb);
const KEYLEN = 64;
const PARAMS = { N: 16384, r: 8, p: 1 };

export const PIN_PATTERN = /^\d{4,6}$/;

export function isValidPin(pin) {
  if (typeof pin !== 'string' || !PIN_PATTERN.test(pin)) return false;
  // reject 1111 / 123456 style PINs, they make the whole lock screen decorative
  if (new Set(pin).size === 1) return false;
  const ascending = '0123456789';
  const descending = '9876543210';
  return !ascending.includes(pin) && !descending.includes(pin);
}

export async function hashPin(pin) {
  const salt = randomBytes(16);
  const key = await scrypt(pin, salt, KEYLEN, PARAMS);
  return `scrypt$${PARAMS.N}$${salt.toString('base64')}$${key.toString('base64')}`;
}

export async function verifyPin(pin, stored) {
  if (typeof stored !== 'string') return false;
  const [scheme, n, saltB64, keyB64] = stored.split('$');
  if (scheme !== 'scrypt') return false;
  const salt = Buffer.from(saltB64, 'base64');
  const expected = Buffer.from(keyB64, 'base64');
  const actual = await scrypt(pin, salt, expected.length, { ...PARAMS, N: Number(n) });
  return timingSafeEqual(actual, expected);
}
