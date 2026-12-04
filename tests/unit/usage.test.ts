/**
 * @file Unit tests for usage data cleaning and brief computation.
 * @module tests/unit/usage
 *
 * Verifies identity normalization, deduplication, order-independent conflict
 * quarantine, missing/invalid metric handling, zero-traffic rate semantics,
 * and expected week-over-week metrics against `data/service-usage.json`.
 */

import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { buildBrief, cleanUsage, type Row } from '../../server/services/usage';

const row = (change: Partial<Row> = {}): Row => ({
  date: '2026-10-01',
  service: 'search',
  region: 'east',
  requests: 100,
  errors: 5,
  cost_usd: 1.23,
  p95_ms: 200,
  ...change,
});
const report = (rows: Row[]) => buildBrief(cleanUsage(rows), null, 'all');

describe('daily reports', () => {
  it('normalizes identity and counts a matching report only once', () => {
    const b = report([row(), row({ service: ' Search ' })]);
    expect(b.services).toEqual(['search']);
    expect(b.summary).toMatchObject({ requests: 100, spend: 1.23 });
    expect(b.acceptedCount).toBe(1);
  });
  it('quarantines every conflicting version regardless of input order, keeping other regions', () => {
    const rows = [
      row(),
      row({ requests: 150 }),
      row({ region: 'west', requests: 300 }),
    ];
    for (const ordered of [rows, [...rows].reverse()]) {
      expect(report(ordered).summary).toMatchObject({
        requests: 300,
        expected: 2,
        rateReports: 1,
      });
    }
  });
  it('keeps usable metrics and divides summed errors by summed requests', () => {
    const b = report([
      row({ p95_ms: null, cost_usd: -10 }),
      row({ date: '2026-10-02', errors: 0, requests: 900 }),
    ]);
    expect(b.summary).toMatchObject({
      requests: 1000,
      errors: 5,
      rate: 0.5,
      spend: 1.23,
      costReports: 1,
    });
  });
  it('distinguishes zero, missing cost, and an undefined rate', () => {
    const b = report([
      row({ requests: 0, errors: 0, cost_usd: null, p95_ms: null }),
    ]);
    expect(b.summary).toMatchObject({ errors: 0, rate: null, spend: null });
    expect(b.byService[0].delta).toBeNull();
  });
});

const supplied = cleanUsage(
  JSON.parse(
    readFileSync(
      new URL('../../data/service-usage.json', import.meta.url),
      'utf8',
    ),
  ),
);
describe('supplied snapshot', () => {
  it('finds the Search regression using two complete weeks', () => {
    const b = buildBrief(supplied, null, 'week');
    expect(b.focus?.name).toBe('search');
    expect(b.focus?.prior.errors).toBe(13495);
    expect(b.focus?.current.errors).toBe(42156);
    expect(b.focus?.delta).toBeCloseTo(1.85457, 4);
    expect(
      b.byService.find((s) => s.name === 'payments-api')?.delta,
    ).toBeNull();
    expect(b.byService.find((s) => s.name === 'web-gateway')?.delta).toBeNull();
    expect(b.acceptedCount).toBe(238);
  });
  it('reconciles a service card with its daily evidence', () => {
    const b = buildBrief(supplied, 'search', 'week');
    expect(b.byService).toHaveLength(1);
    expect(b.daily).toHaveLength(7);
    expect(b.daily.reduce((sum, d) => sum + (d.errors ?? 0), 0)).toBe(
      b.summary.errors,
    );
    expect(b.summary.rate).toBeCloseTo(2.69508, 5);
  });
  it('retains a calendar row for a missing report and flags incomplete monthly spend', () => {
    const b = buildBrief(supplied, 'web-gateway', 'all');
    expect(b.daily).toHaveLength(30);
    expect(b.daily.find((d) => d.date === '2026-10-19')).toMatchObject({
      rate: null,
      requests: null,
      p95: null,
    });
    expect(buildBrief(supplied, 'search', 'all').summary).toMatchObject({
      costReports: 29,
      expected: 30,
    });
  });
});
