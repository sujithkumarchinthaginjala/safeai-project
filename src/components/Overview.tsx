/**
 * @file Core brief presentation components (`Focus`, `Metrics`, `ServiceTable`, `DailyTable`).
 * @module components/Overview
 *
 * Renders the weekly priority callout alongside the comparison trend chart,
 * period summary metric cards with report-coverage indicators, the ranked
 * service overview table, and the newest-first daily evidence table.
 */

import type { Brief } from '../../server/services/usage';
import type { PagedBrief } from '../../server/services/pagination';
import { count, dateLabel, dates, money, rate } from '../utils/format';
import { Trend } from './Trend';
import { Pagination } from './Navigation';

export function Focus({
  brief: b,
  select,
  focusName,
}: {
  brief: Brief;
  select: (name: string) => void;
  focusName: string;
}) {
  const f = b.focus;
  const change = f?.delta ?? null;
  const deltaErrors =
    f && f.prior.errors !== null && f.current.errors !== null
      ? f.current.errors - f.prior.errors
      : null;
  const worsened = change !== null && change > 0;
  const title = f
    ? worsened
      ? 'Investigate ' + focusName
      : focusName + ' this week'
    : 'No service flagged';
  return (
    <section className="focus" aria-label="Weekly priority">
      <div className="focus-copy">
        <div className="overline">
          <span className="radar" aria-hidden="true" />
          Weekly focus
        </div>
        <h2>{title}</h2>
        <p>
          {f && change !== null ? (
            <>
              Error rate{' '}
              {worsened ? 'rose' : change < 0 ? 'fell' : 'held steady'} from{' '}
              <strong>{rate(f.prior.rate)}</strong> to{' '}
              <strong>{rate(f.current.rate)}</strong>.{' '}
              {deltaErrors !== null && (
                <>
                  That’s{' '}
                  <strong>
                    {count(Math.abs(deltaErrors))}{' '}
                    {deltaErrors >= 0 ? 'more' : 'fewer'}
                  </strong>{' '}
                  failed requests than the previous week.
                </>
              )}
            </>
          ) : f ? (
            'The weekly comparison needs seven complete daily reports in both weeks.'
          ) : (
            'No increase was found among services with two complete weeks of reports.'
          )}
        </p>
        {f && !b.service ? (
          <button className="focus-btn" onClick={() => select(f.name)}>
            View {focusName}
          </button>
        ) : (
          <span className="focus-date">
            {dates(b.weekStart, b.end)} compared with{' '}
            {dates(b.priorStart, b.priorEnd)}
          </span>
        )}
      </div>
      <Trend brief={b} focusName={focusName} />
    </section>
  );
}

export function Metrics({ brief }: { brief: Brief }) {
  const s = brief.summary;
  const entries = [
    [
      'Failed requests',
      count(s.errors),
      'Across ' + count(s.requests) + ' reported requests',
      s.errorReports,
      '!',
    ],
    [
      'Error rate',
      rate(s.rate),
      'Share of reported requests that failed',
      s.rateReports,
      '%',
    ],
    [
      'Reported spend',
      money(s.spend),
      'USD across the selected period',
      s.costReports,
      '$',
    ],
  ] as const;
  return (
    <section className="metrics" aria-label="Period totals">
      {entries.map(([label, value, detail, coverage, icon], i) => (
        <article className="metric" key={label}>
          <div className="metric-label">
            <span className={'metric-icon icon-' + i} aria-hidden="true">
              {icon}
            </span>
            {label}
          </div>
          <div className="metric-number">{value}</div>
          <p>
            {coverage < s.expected
              ? 'Partial · ' + coverage + ' of ' + s.expected + ' reports'
              : detail}
          </p>
        </article>
      ))}
    </section>
  );
}

export function ServiceTable({
  brief,
  select,
  onPage,
}: {
  brief: PagedBrief;
  select: (name: string) => void;
  onPage: (page: number) => void;
}) {
  return (
    <section className="panel" aria-labelledby="services-heading">
      <div className="panel-head">
        <div>
          <h2 id="services-heading">Service overview</h2>
          <p>Ranked by weekly change in error rate.</p>
        </div>
        <span className="total">{brief.pagination.total} services</span>
      </div>
      <div
        className="scroll"
        tabIndex={0}
        aria-label="Scrollable service table"
      >
        <table>
          <thead>
            <tr>
              <th>Service</th>
              <th>Requests</th>
              <th>Failed</th>
              <th>Error rate</th>
              <th>Weekly change¹</th>
              <th>Spend</th>
            </tr>
          </thead>
          <tbody>
            {brief.byService.map((s) => (
              <tr key={s.name}>
                <th scope="row">
                  <button
                    className="service-link"
                    onClick={() => select(s.name)}
                  >
                    <span className="service-symbol" aria-hidden="true">
                      {s.name.slice(0, 2).toUpperCase()}
                    </span>
                    {s.name}
                  </button>
                </th>
                <td>
                  {count(s.requests)}
                  {s.trafficReports < s.expected && '*'}
                </td>
                <td>
                  {count(s.errors)}
                  {s.errorReports < s.expected && '*'}
                </td>
                <td>
                  {rate(s.rate)}
                  {s.rateReports < s.expected && '*'}
                </td>
                <td>
                  <Delta value={s.delta} />
                </td>
                <td>
                  {money(s.spend)}
                  {s.costReports < s.expected && '*'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination brief={brief} onPage={onPage} />
      <div className="footnote">
        ¹ Latest seven days versus the prior seven, in percentage points.{' '}
        {brief.byService.some(
          (s) => s.costReports < s.expected || s.rateReports < s.expected,
        ) && '* Partial coverage.'}
      </div>
    </section>
  );
}
function Delta({ value }: { value: number | null }) {
  if (value === null) return <span className="muted">Incomplete</span>;
  if (Math.abs(value) < 0.005)
    return (
      <span className="muted">
        {value === 0 ? 'Unchanged' : 'Within 0.01 pp'}
      </span>
    );
  return (
    <span className={'delta ' + (value > 0 ? 'up' : 'down')}>
      {value > 0 ? '+' : ''}
      {value.toFixed(2)} pp
    </span>
  );
}

export function DailyTable({
  brief,
  onPage,
}: {
  brief: PagedBrief;
  onPage: (page: number) => void;
}) {
  return (
    <section className="panel" aria-labelledby="daily-heading">
      <div className="panel-head">
        <div>
          <h2 id="daily-heading">Daily evidence</h2>
          <p>Daily traffic, errors, latency and spend · Newest first</p>
        </div>
      </div>
      <div className="scroll" tabIndex={0} aria-label="Scrollable daily data">
        <table>
          <thead>
            <tr>
              {[
                'Date',
                'Requests',
                'Failed',
                'Error rate',
                'Daily p95',
                'Spend',
              ].map((t) => (
                <th key={t}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {brief.daily.map((d) => (
              <tr key={d.date}>
                <th scope="row">{dateLabel(d.date)}</th>
                <td>{count(d.requests)}</td>
                <td>{count(d.errors)}</td>
                <td>{rate(d.rate)}</td>
                <td>{d.p95 === null ? '—' : count(d.p95) + ' ms'}</td>
                <td>{money(d.spend)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination brief={brief} onPage={onPage} />
      <div className="footnote">
        Daily p95 is the time within which 95% of requests finished in a
        reporting region. A dash indicates an unavailable measurement.
      </div>
    </section>
  );
}
