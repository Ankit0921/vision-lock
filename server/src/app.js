import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { config } from './config.js';
import { authRoutes } from './routes/auth.routes.js';
import { faceRoutes } from './routes/face.routes.js';
import { detectionRoutes } from './routes/detection.routes.js';
import { errorHandler, notFound } from './middleware/error.js';

export function createApp() {
  const app = express();

  app.set('trust proxy', config.isProd ? 1 : false);
  app.disable('x-powered-by');

  app.use(helmet({
    // the SPA is served separately; the API returns JSON only
    contentSecurityPolicy: { directives: { defaultSrc: ["'none'"], frameAncestors: ["'none'"] } },
    crossOriginResourcePolicy: { policy: 'same-site' },
    referrerPolicy: { policy: 'no-referrer' },
  }));

  app.use(cors({
    origin: config.clientOrigin.split(',').map((o) => o.trim()),
    methods: ['GET', 'POST', 'DELETE'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    credentials: false,
    maxAge: 600,
  }));

  // a 128-float descriptor is ~3KB; nothing legitimate is larger
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (req, res) => res.json({ ok: true, threshold: config.faceMatchThreshold }));
  app.use('/api/auth', authRoutes);
  app.use('/api/face', faceRoutes);
  app.use('/api/detections', detectionRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
