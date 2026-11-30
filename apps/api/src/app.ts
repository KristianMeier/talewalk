import express, { type Express } from 'express';
import helmet from 'helmet';

export function createApp(): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet());
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, commit: process.env['VERCEL_GIT_COMMIT_SHA'] ?? null });
  });
  app.use((_req, res) => {
    res.status(404).json({ error: { code: 'NOT_FOUND' } });
  });
  return app;
}
