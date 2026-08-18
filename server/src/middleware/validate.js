import { badRequest } from '../utils/http.js';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export function requireString(body, field, { min = 1, max = 200 } = {}) {
  const value = body?.[field];
  if (typeof value !== 'string') throw badRequest(`${field} is required`);
  const trimmed = value.trim();
  if (trimmed.length < min || trimmed.length > max) {
    throw badRequest(`${field} must be ${min}-${max} characters`);
  }
  return trimmed;
}

export function requireEmail(body, field = 'email') {
  const value = requireString(body, field, { min: 5, max: 160 }).toLowerCase();
  if (!EMAIL.test(value)) throw badRequest('Enter a valid email address');
  return value;
}
