import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../server/app';

let server: Server, base: string;
beforeAll(async () => {
  server = createApp().listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port;
});
afterAll(
  () =>
    new Promise<void>((resolve, reject) =>
      server.close((err) => (err ? reject(err) : resolve())),
    ),
);
it('serves a filtered summary with its daily records over HTTP', async () => {
  const res = await fetch(base + '/api/usage?service=search&period=week');
  expect(res.status).toBe(200);
  const body = await res.json();
  expect(body.service).toBe('search');
  expect(body.summary.errors).toBe(42156);
  expect(body.daily).toHaveLength(7);
});
it.each(['service=unknown', 'period=month', 'service=ledger&service=search'])(
  'rejects unsupported filters: %s',
  async (query) => {
    const res = await fetch(base + '/api/usage?' + query);
    expect(res.status).toBe(400);
    expect(await res.json()).toHaveProperty('error');
  },
);
