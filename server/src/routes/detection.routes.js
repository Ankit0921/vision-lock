import { Router } from 'express';
import * as detections from '../controllers/detection.controller.js';
import { authenticate } from '../middleware/auth.js';
import { apiLimiter } from '../middleware/rateLimit.js';

export const detectionRoutes = Router();

detectionRoutes.use(apiLimiter, authenticate({ scopes: ['session'] }));
detectionRoutes.post('/', detections.record);
detectionRoutes.get('/', detections.list);
detectionRoutes.delete('/', detections.clear);
