/**
 * @file Integration tests for the Netlify Functions v2 API entry point.
 * @module tests/integration/netlify
 *
 * Verifies that `netlify/functions/api.ts` exposes the `/api/*` path config
 * and serves `/api/catalog`, `/api/usage`, validation errors, 404s, and 405s
 * consistently with the Express server.
 */

import { describe, expect, it } from 'vitest';
import handler, { config } from '../../netlify/functions/api';

describe('Netlify API function', () => {
  it('routes all /api/* traffic via Netlify Functions v2 config', () => {
    expect(config.path).toBe('/api/*');
  });

  it('serves /api/catalog with all four service groups', async () => {
    const res = await handler(
      new Request('https://example.netlify.app/api/catalog'),
    );
    expect(res.status).toBe(200);
    const groups = await res.json();
    expect(groups).toHaveLength(4);
  });

  it('serves /api/usage with filters and pagination', async () => {
    const res = await handler(
      new Request(
        'https://example.netlify.app/api/usage?service=search&period=week&page=1',
      ),
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.service).toBe('search');
    expect(body.summary.errors).toBe(42156);
    expect(body.daily).toHaveLength(7);
  });

  it('rejects unsupported query filters with HTTP 400 and unknown routes with 404', async () => {
    const badFilter = await handler(
      new Request(
        'https://example.netlify.app/api/usage?service=ledger&service=search',
      ),
    );
    expect(badFilter.status).toBe(400);
    expect(await badFilter.json()).toHaveProperty('error');

    const unknown = await handler(
      new Request('https://example.netlify.app/api/missing'),
    );
    expect(unknown.status).toBe(404);
    expect(await unknown.json()).toEqual({ error: 'Unknown API route.' });
  });

  it('rejects non-GET/HEAD methods with HTTP 405', async () => {
    const res = await handler(
      new Request('https://example.netlify.app/api/usage', { method: 'POST' }),
    );
    expect(res.status).toBe(405);
    expect(await res.json()).toEqual({ error: 'Method not allowed.' });
  });
});
