import { Router } from 'express';
import * as auth from '../controllers/auth.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authLimiter, registerLimiter } from '../middleware/rateLimit.js';

export const authRoutes = Router();

authRoutes.post('/register', registerLimiter, auth.register);
authRoutes.post('/login', authLimiter, auth.login);
authRoutes.get('/me', authenticate({ scopes: ['setup', 'session'] }), auth.me);
authRoutes.post('/logout-all', authenticate({ scopes: ['setup', 'session'] }), auth.logoutAll);
