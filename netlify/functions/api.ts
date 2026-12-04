/**
 * @file Netlify Functions v2 serverless API entry point.
 * @module netlify/functions/api
 *
 * Serves `/api/*` routes (`/api/catalog`, `/api/usage`) on Netlify using the
 * shared API handler and a statically bundled copy of `data/service-usage.json`.
 */

import usageData from '../../data/service-usage.json';
import { createApiHandler } from '../../server/services/api';

const api = createApiHandler(usageData);

/** Routes incoming `/api/*` Web Requests to the Service Pulse API handler. */
export default async function handler(req: Request): Promise<Response> {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return Response.json({ error: 'Method not allowed.' }, { status: 405 });
  }
  const url = new URL(req.url);
  const { status, body } = api.handle(url.pathname, url.searchParams);
  if (req.method === 'HEAD') {
    return new Response(null, {
      status,
      headers: { 'content-type': 'application/json; charset=utf-8' },
    });
  }
  return Response.json(body, { status });
}

export const config = {
  path: '/api/*',
} as const;
