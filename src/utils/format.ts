/**
 * @file Display formatting helpers for counts, percentages, currency, and UTC dates.
 * @module utils/format
 *
 * Standardizes numeric and date presentation across brief cards, tables,
 * and chart labels, rendering an em dash (`—`) for null/unavailable metrics.
 */

export const count = (n: number | null) =>
  n === null ? '—' : n.toLocaleString('en-US');
export const rate = (n: number | null) =>
  n === null ? '—' : n.toFixed(2) + '%';
export const money = (n: number | null) =>
  n === null
    ? '—'
    : n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
export const dateLabel = (iso: string, year = false) =>
  new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(year ? { year: 'numeric' } : {}),
    timeZone: 'UTC',
  }).format(new Date(iso + 'T00:00:00Z'));
export const dates = (start: string, end: string) =>
  dateLabel(start) + ' – ' + dateLabel(end);
