export const count = (n: number | null) =>
  n === null ? '—' : n.toLocaleString('en-US');
export const rate = (n: number | null) =>
  n === null ? '—' : n.toFixed(2) + '%';
export const money = (n: number | null) =>
  n === null
    ? '—'
    : n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
export const nameOf = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
export const dateLabel = (iso: string, year = false) =>
  new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    ...(year ? { year: 'numeric' } : {}),
    timeZone: 'UTC',
  }).format(new Date(iso + 'T00:00:00Z'));
export const dates = (start: string, end: string) =>
  dateLabel(start) + ' – ' + dateLabel(end);
