/**
 * @file Usage ingestion, data-quality normalization, and brief aggregation engine.
 * @module server/services/usage
 *
 * Cleans raw service-usage records (normalizing service IDs, deduplicating
 * identical reports, quarantining conflicting regional versions, validating
 * non-negative metrics, and recording calendar gaps) and computes fleet,
 * category, or service-level briefs with week-over-week error-rate comparisons.
 */

export type Row = {
  date: string;
  service: string;
  region: string;
  requests: number | null;
  errors: number | null;
  cost_usd: number | null;
  p95_ms: number | null;
};
type Note = { date: string; service: string; message: string };
export type Period = 'week' | 'all';
const dayMs = 86_400_000;
const utc = (date: string) => Date.parse(date + 'T00:00:00Z');
export const offset = (date: string, days: number) =>
  new Date(utc(date) + days * dayMs).toISOString().slice(0, 10);
const validNumber = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value) && value >= 0;
const validCount = (value: unknown): value is number =>
  validNumber(value) && Number.isSafeInteger(value);
const key = (service: string, region: string) =>
  JSON.stringify([service, region]);

/** One daily report is expected per observed service/region pair. Keep the original file immutable. */
export function cleanUsage(input: unknown) {
  if (!Array.isArray(input) || input.length === 0)
    throw new Error('Usage data must be a nonempty array');
  const notes: Note[] = [];
  const groups = new Map<
    string,
    {
      date: string;
      service: string;
      region: string;
      variants: Map<string, Row>;
    }
  >();
  const sources = new Map<string, { service: string; region: string }>();
  const dates = new Set<string>();
  for (const raw of input) {
    if (
      !raw ||
      typeof raw.date !== 'string' ||
      !/^\d{4}-\d{2}-\d{2}$/.test(raw.date) ||
      !Number.isFinite(utc(raw.date)) ||
      offset(raw.date, 0) !== raw.date ||
      typeof raw.service !== 'string' ||
      !raw.service.trim() ||
      typeof raw.region !== 'string' ||
      !raw.region.trim()
    ) {
      throw new Error('Usage record lacks a valid date, service or region');
    }
    const { date } = raw as { date: string };
    const service = raw.service.trim().toLowerCase() as string;
    const region = raw.region.trim() as string;
    const source = key(service, region);
    sources.set(source, { service, region });
    dates.add(date);
    if (service !== raw.service)
      notes.push({
        date,
        service,
        message: 'Normalized service name from ' + raw.service + '.',
      });
    const id = date + source;
    const group = groups.get(id) ?? {
      date,
      service,
      region,
      variants: new Map<string, Row>(),
    };
    const signature = JSON.stringify([
      raw.requests,
      raw.errors,
      raw.p95_ms,
      raw.cost_usd,
    ]);
    if (group.variants.has(signature)) {
      notes.push({
        date,
        service,
        message: 'Counted one copy of a repeated daily report.',
      });
      continue;
    }
    const requests = validCount(raw.requests) ? raw.requests : null;
    const errors =
      validCount(raw.errors) && (requests === null || raw.errors <= requests)
        ? raw.errors
        : null;
    const p95_ms = validNumber(raw.p95_ms) ? raw.p95_ms : null;
    const cost_usd = validNumber(raw.cost_usd) ? raw.cost_usd : null;
    for (const [label, value] of Object.entries({
      requests,
      errors,
      'daily p95': p95_ms,
      cost: cost_usd,
    })) {
      if (value === null)
        notes.push({
          date,
          service,
          message:
            'Missing or invalid ' + label + '. Excluded from that metric.',
        });
    }
    group.variants.set(signature, {
      date,
      service,
      region,
      requests,
      errors,
      p95_ms,
      cost_usd,
    });
    groups.set(id, group);
  }
  const rows: Row[] = [];
  for (const { date, service, variants } of groups.values()) {
    if (variants.size === 1) rows.push(...variants.values());
    else
      notes.push({
        date,
        service,
        message:
          'Conflicting reports for the same region. All versions excluded.',
      });
  }
  const sortedDates = [...dates].sort();
  const first = sortedDates[0],
    last = sortedDates[sortedDates.length - 1];
  for (let date = first; date <= last; date = offset(date, 1)) {
    for (const [source, { service }] of sources) {
      if (!groups.has(date + source))
        notes.push({
          date,
          service,
          message: 'Expected daily report missing. Left as a gap.',
        });
    }
  }
  return {
    rows,
    first,
    last,
    sources: [...sources.values()],
    notes: notes.sort((a, b) => a.date.localeCompare(b.date)),
    rawCount: input.length,
  };
}

type Dataset = ReturnType<typeof cleanUsage>;
function totals(rows: Row[], expected: number) {
  let requests = 0,
    errors = 0,
    cents = 0,
    pairedRequests = 0,
    pairedErrors = 0;
  let trafficReports = 0,
    errorReports = 0,
    costReports = 0,
    rateReports = 0;
  for (const row of rows) {
    if (row.requests !== null) {
      requests += row.requests;
      trafficReports++;
    }
    if (row.errors !== null) {
      errors += row.errors;
      errorReports++;
    }
    if (row.cost_usd !== null) {
      cents += Math.round(row.cost_usd * 100);
      costReports++;
    }
    if (row.requests !== null && row.errors !== null) {
      pairedRequests += row.requests;
      pairedErrors += row.errors;
      rateReports++;
    }
  }
  return {
    requests: trafficReports ? requests : null,
    errors: errorReports ? errors : null,
    spend: costReports ? cents / 100 : null,
    rate: pairedRequests ? (100 * pairedErrors) / pairedRequests : null,
    trafficReports,
    errorReports,
    costReports,
    rateReports,
    expected,
  };
}

export function buildBrief(
  data: Dataset,
  service: string | null,
  period: Period,
  groupServices?: readonly string[],
) {
  const services = [...new Set(data.sources.map((s) => s.service))].sort();
  const available = service ? [service] : (groupServices ?? services);
  const weekStart = offset(data.last, -6),
    priorStart = offset(data.last, -13),
    priorEnd = offset(data.last, -7);
  const start =
    period === 'all' || data.first > weekStart ? data.first : weekStart;
  const selected = data.rows.filter((r) => available.includes(r.service));
  const sources = data.sources.filter((s) => available.includes(s.service));
  const rangeRows = selected.filter((r) => r.date >= start);
  const days = (utc(data.last) - utc(start)) / dayMs + 1;
  const summary = totals(rangeRows, days * sources.length);
  const byService = available
    .map((name) => {
      const rows = selected.filter((r) => r.service === name);
      const sourceCount = sources.filter((s) => s.service === name).length;
      const current = totals(
        rows.filter((r) => r.date >= weekStart),
        7 * sourceCount,
      );
      const prior = totals(
        rows.filter((r) => r.date >= priorStart && r.date <= priorEnd),
        7 * sourceCount,
      );
      const comparable = [current, prior].every(
        (s) => s.expected === s.rateReports && s.rate !== null,
      );
      const delta = comparable ? current.rate! - prior.rate! : null;
      return {
        name,
        ...totals(
          rows.filter((r) => r.date >= start),
          days * sourceCount,
        ),
        delta,
        current,
        prior,
      };
    })
    .sort(
      (a, b) =>
        (b.delta ?? -Infinity) - (a.delta ?? -Infinity) ||
        a.name.localeCompare(b.name),
    );
  const candidate = byService.find((s) => s.delta !== null && s.delta > 0);
  const daily = (date: string, rows: Row[], expected: number) => {
    const reports = rows.filter((r) => r.date === date);
    return {
      date,
      ...totals(reports, expected),
      p95: expected === 1 && reports.length === 1 ? reports[0].p95_ms : null,
    };
  };
  const focus = candidate ?? (service ? byService[0] : undefined);
  const focusRows = selected.filter((r) => r.service === focus?.name);
  const focusSources = sources.filter((s) => s.service === focus?.name).length;
  const trend = focus
    ? Array.from({ length: 7 }, (_, i) => ({
        current: daily(offset(weekStart, i), focusRows, focusSources),
        prior: daily(offset(priorStart, i), focusRows, focusSources),
      }))
    : [];
  return {
    services,
    service,
    period,
    start,
    end: data.last,
    first: data.first,
    weekStart,
    priorStart,
    priorEnd,
    summary,
    byService,
    focus: focus ?? null,
    trend,
    daily: service
      ? Array.from({ length: days }, (_, i) =>
          daily(offset(start, i), selected, sources.length),
        )
      : [],
    notes: data.notes,
    rawCount: data.rawCount,
    acceptedCount: data.rows.length,
  };
}
export type Brief = ReturnType<typeof buildBrief>;
