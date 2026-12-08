import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { assertAuthConfiguration } from './api/middleware.ts';
import { apiRouter } from './api/routes.ts';
import { db } from './database/db.ts';

export function createApp() {
  assertAuthConfiguration();
  const app = express();

  // Basic CORS & JSON parsing
  app.use(cors());
  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // Health check endpoint
  app.get('/api/health', async (_req, res) => {
    const dbStatus = await db.checkConnection();
    res.json({
      status: dbStatus.connected ? 'ok' : 'degraded',
      database: dbStatus.backend,
      database_connected: dbStatus.connected,
      ...(dbStatus.error ? { database_error: dbStatus.error } : {}),
      timestamp: new Date().toISOString(),
    });
  });

  // Mount API Router
  app.use('/api', apiRouter);

  return app;
}
