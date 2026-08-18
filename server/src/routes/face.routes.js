import { Router } from 'express';
import * as face from '../controllers/face.controller.js';
import { authenticate } from '../middleware/auth.js';
import { authLimiter, apiLimiter } from '../middleware/rateLimit.js';

export const faceRoutes = Router();

// enrolment is allowed with a setup token (straight after registering) or a live session
faceRoutes.post('/enroll', apiLimiter, authenticate({ scopes: ['setup', 'session'] }), face.enroll);
faceRoutes.delete('/enroll', authenticate({ scopes: ['session'] }), face.removeTemplate);

// 1:1, against the identity in the token
faceRoutes.post('/verify', authLimiter, authenticate({ scopes: ['setup', 'session'] }), face.verify);

// 1:N, the unlock screen. Unauthenticated by design, hard rate limited.
faceRoutes.post('/identify', authLimiter, face.identify);

faceRoutes.get('/status', authLimiter, face.status);
