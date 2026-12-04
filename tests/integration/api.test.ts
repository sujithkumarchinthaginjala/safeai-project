/**
 * @file HTTP integration tests for the Express API routes.
 * @module tests/integration/api
 *
 * Starts an ephemeral HTTP listener using `createApp()` and verifies
 * `/api/catalog` grouping and metadata, `/api/usage` filtering and 400
 * validation errors, category rollups, pagination, and page clamping.
 */

import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { createApp } from '../../server/app';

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
it.each([
  'service=unknown',
  'period=month',
  'service=ledger&service=search',
  'category=missing',
  'category=finance&service=search',
  'page=0',
  'page=-1',
  'page=1.5',
  'page=1&page=2',
])('rejects unsupported filters: %s', async (query) => {
  const res = await fetch(base + '/api/usage?' + query);
  expect(res.status).toBe(400);
  expect(await res.json()).toHaveProperty('error');
});

it('lists every observed service once with functional grouping and region metadata', async () => {
  const res = await fetch(base + '/api/catalog');
  const groups: import('../../server/services/catalog').Catalog = await res.json();
  expect(groups).toHaveLength(4);
  const services = groups.flatMap((group) => group.services);
  expect(services).toHaveLength(8);
  expect(new Set(services.map((s) => s.id)).size).toBe(8);
  expect(
    groups.find((group) => group.id === 'discovery')?.services,
  ).toContainEqual(
    expect.objectContaining({ id: 'search', regions: ['ap-southeast-1'] }),
  );
});
const usage = async (query: string) =>
  (await (
    await fetch(base + '/api/usage?' + query)
  ).json()) as import('../../server/services/pagination').PagedBrief;
it('limits category totals, coverage, and the weekly finding to group members', async () => {
  const [category, search, reports] = await Promise.all(
    [
      'category=discovery&page=1',
      'service=search&page=1',
      'service=reports&page=1',
    ].map(usage),
  );
  expect(category.summary.errors).toBe(
    search.summary.errors! + reports.summary.errors!,
  );
  expect(category.byService.map((s) => s.name).sort()).toEqual([
    'reports',
    'search',
  ]);
  expect(category.summary.expected).toBe(14);
  expect(category.focus?.name).toBe('search');
  expect((await usage('category=finance&page=1')).focus?.name).not.toBe(
    'search',
  );
});
it('pages the ranked fleet without duplication and preserves the full-period totals', async () => {
  const [first, second] = await Promise.all(['page=1', 'page=2'].map(usage));
  expect(first.byService).toHaveLength(5);
  expect(second.byService).toHaveLength(3);
  expect(
    new Set([...first.byService, ...second.byService].map((s) => s.name)).size,
  ).toBe(8);
  expect(first.summary).toEqual(second.summary);
});
it('pages daily evidence newest first and clamps an oversized page to the last page', async () => {
  const pages = await Promise.all(
    [1, 2, 3, 4, 99].map((page) =>
      usage('service=web-gateway&period=all&page=' + page),
    ),
  );
  const dates = pages.flatMap((p) => p.daily.map((d) => d.date));
  expect(new Set(dates).size).toBe(30);
  expect(dates).toEqual([...dates].sort().reverse());
  expect(pages[4].pagination).toEqual({
    page: 5,
    pages: 5,
    total: 30,
    first: 29,
    last: 30,
  });
  expect(pages[4].summary).toEqual(pages[0].summary);
  expect(pages[1].daily.find((d) => d.date === '2026-10-19')?.rate).toBeNull();
});
