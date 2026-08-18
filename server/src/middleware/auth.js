import { User } from '../models/User.js';
import { verifyToken } from '../services/token.service.js';
import { unauthorized, forbidden } from '../utils/http.js';

/**
 * Resolves the principal from the Authorization header only.
 * Nothing about identity or unlock state is ever taken from the request body.
 */
export function authenticate({ scopes = ['session'] } = {}) {
  return async function authMiddleware(req, res, next) {
    try {
      const header = req.get('authorization') || '';
      const [scheme, token] = header.split(' ');
      if (scheme !== 'Bearer' || !token) throw unauthorized('Missing bearer token');

      let claims;
      try {
        claims = verifyToken(token);
      } catch (err) {
        throw unauthorized(err.name === 'TokenExpiredError' ? 'Session expired' : 'Invalid token');
      }

      if (!scopes.includes(claims.scope)) throw forbidden('Token scope is not sufficient');

      const user = await User.findById(claims.sub);
      if (!user) throw unauthorized('Account no longer exists');
      if (user.tokenVersion !== claims.v) throw unauthorized('Session revoked');

      req.user = user;
      req.tokenScope = claims.scope;
      req.authMethod = claims.method;
      next();
    } catch (err) {
      next(err);
    }
  };
}
