/**
 * @file Express application factory and HTTP API route handlers.
 * @module server/app
 *
 * Loads and cleans the bundled usage snapshot on startup, builds the functional
 * service catalog, validates query parameters (`service`, `category`, `period`,
 * `page`), and exposes `GET /api/catalog` and `GET /api/usage`.
 */

import express from 'express';
import { readFileSync } from 'node:fs';
import { buildBrief, cleanUsage } from './services/usage';
import { serviceCatalog } from './services/catalog';
import { pageBrief } from './services/pagination';

export function createApp(
  input: unknown = JSON.parse(
    readFileSync(
      new URL('../data/service-usage.json', import.meta.url),
      'utf8',
    ),
  ),
) {
  const data = cleanUsage(input);
  const catalog = serviceCatalog(data.sources);
  const app = express();
  app.disable('x-powered-by');
  app.get('/api/catalog', (_req, res) => {
    res.json(catalog);
  });
  app.get('/api/usage', (req, res) => {
    const { service, period = 'week', category, page } = req.query;
    const group = catalog.find((g) => g.id === category);
    if (category !== undefined && (!group || service !== undefined)) {
      res
        .status(400)
        .json({ error: 'Choose one known category or one service.' });
      return;
    }
    if (
      page !== undefined &&
      (typeof page !== 'string' ||
        !/^[1-9]\d*$/.test(page) ||
        !Number.isSafeInteger(Number(page)))
    ) {
      res.status(400).json({ error: 'Page must be a positive whole number.' });
      return;
    }
    if (period !== 'week' && period !== 'all') {
      res.status(400).json({ error: 'Choose a period of week or all.' });
      return;
    }
    if (
      service !== undefined &&
      (typeof service !== 'string' ||
        !data.sources.some((s) => s.service === service))
    ) {
      res.status(400).json({
        error: 'Unknown service. Clear the filter to see all services.',
      });
      return;
    }
    const brief = buildBrief(
      data,
      service ?? null,
      period,
      group?.services.map((s) => s.id),
    );
    res.json(
      page === undefined
        ? brief
        : pageBrief(brief, Number(page), group?.id ?? null),
    );
  });
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Unknown API route.' });
  });
  return app;
}
