import express from 'express';
import { readFileSync } from 'node:fs';
import { buildBrief, cleanUsage } from './usage';

export function createApp(
  input: unknown = JSON.parse(
    readFileSync(
      new URL('../data/service-usage.json', import.meta.url),
      'utf8',
    ),
  ),
) {
  const data = cleanUsage(input);
  const app = express();
  app.disable('x-powered-by');
  app.get('/api/usage', (req, res) => {
    const { service, period = 'week' } = req.query;
    if (period !== 'week' && period !== 'all') {
      res.status(400).json({ error: 'Choose a period of week or all.' });
      return;
    }
    if (
      service !== undefined &&
      (typeof service !== 'string' ||
        !data.sources.some((s) => s.service === service))
    ) {
      res
        .status(400)
        .json({
          error: 'Unknown service. Clear the filter to see all services.',
        });
      return;
    }
    res.json(buildBrief(data, service ?? null, period));
  });
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Unknown API route.' });
  });
  return app;
}
