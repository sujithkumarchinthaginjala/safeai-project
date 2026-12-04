/**
 * @file Express application factory and HTTP API route handlers.
 * @module server/app
 *
 * Loads the bundled usage snapshot on startup and delegates `/api/catalog`,
 * `/api/usage`, and unknown `/api/*` routes to the shared API handler.
 */

import express from 'express';
import { readFileSync } from 'node:fs';
import { createApiHandler } from './services/api';

export function createApp(
  input: unknown = JSON.parse(
    readFileSync(
      new URL('../data/service-usage.json', import.meta.url),
      'utf8',
    ),
  ),
) {
  const api = createApiHandler(input);
  const app = express();
  app.disable('x-powered-by');
  app.get('/api/catalog', (_req, res) => {
    const { status, body } = api.handle('/api/catalog', new URLSearchParams());
    res.status(status).json(body);
  });
  app.get('/api/usage', (req, res) => {
    const queryIndex = req.originalUrl.indexOf('?');
    const params = new URLSearchParams(
      queryIndex === -1 ? '' : req.originalUrl.slice(queryIndex + 1),
    );
    const { status, body } = api.handle('/api/usage', params);
    res.status(status).json(body);
  });
  app.use('/api', (_req, res) => {
    const { status, body } = api.handle('/api', new URLSearchParams());
    res.status(status).json(body);
  });
  return app;
}
