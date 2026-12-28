import express, { type Express } from 'express';
import type { Config } from './config.ts';
import type { Db } from './db.ts';
import { HttpError } from './errors.ts';
import { handleErrors, requireUser } from './middleware.ts';
import { authRoutes } from './routes/auth.ts';
import { clinicRoutes } from './routes/clinic.ts';

export function createApp(db: Db, config: Config, isReady: () => boolean = () => true): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1); // nginx is the only one in front
  app.use(express.json({ limit: '20kb' }));

  app.get('/api/health', async (_req, res) => {
    const connected = isReady() && (await db.query('SELECT 1').then(() => true, () => false));
    res.status(connected ? 200 : 503).json({
      status: connected ? 'ok' : 'unavailable',
      database: connected ? 'connected' : 'disconnected',
    });
  });

  app.use('/api', (_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  app.use('/api/auth', authRoutes(db, config));
  app.use('/api', requireUser(db, config.cookieName), clinicRoutes(db, config));
  app.use(() => {
    throw new HttpError(404, 'Not found.');
  });
  app.use(handleErrors);
  return app;
}
