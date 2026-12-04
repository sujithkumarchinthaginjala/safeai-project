/**
 * @file Weekly error-rate comparison SVG sparkline/line chart.
 * @module components/Trend
 *
 * Plots daily error rates for the latest 7-day window against the prior 7-day
 * window for the current focus service, breaking SVG paths across days with
 * incomplete or missing report coverage.
 */

import type { Brief } from '../../server/services/usage';
import { dateLabel, dates, rate } from '../utils/format';

export function Trend({
  brief,
  focusName,
}: {
  brief: Brief;
  focusName: string;
}) {
  const { trend, focus } = brief;
  if (!focus || !trend.length) return null;
  const maximum = Math.max(
    1,
    Math.ceil(
      Math.max(
        ...trend.flatMap((p) => [p.current.rate ?? 0, p.prior.rate ?? 0]),
      ),
    ),
  );
  const x = (i: number) => 36 + i * 51;
  const y = (n: number) => 86 - (70 * n) / maximum;
  function line(series: 'current' | 'prior') {
    let previousValid = false;
    return trend
      .map((point, i) => {
        const { rate: value, expected, rateReports } = point[series];
        if (value === null || expected !== rateReports) {
          previousValid = false;
          return '';
        }
        const segment = (previousValid ? 'L' : 'M') + x(i) + ' ' + y(value);
        previousValid = true;
        return segment;
      })
      .join(' ');
  }
  return (
    <figure className="trend">
      <figcaption>
        {focusName} error rate <span>Daily · % of requests</span>
      </figcaption>
      <svg
        viewBox="0 0 356 111"
        role="img"
        aria-label={
          focusName +
          ' daily error rate, latest week compared with previous week'
        }
      >
        {[0, maximum / 2, maximum].map((tick) => (
          <g key={tick}>
            <line
              x1="36"
              x2="342"
              y1={y(tick)}
              y2={y(tick)}
              className="gridline"
            />
            <text x="25" y={y(tick) + 4} textAnchor="end">
              {tick}%
            </text>
          </g>
        ))}
        <path d={line('prior')} className="prior-line" />
        <path d={line('current')} className="current-line" />
        {trend.map(
          ({ current }, i) =>
            current.rate !== null &&
            current.rateReports === current.expected && (
              <circle
                key={i}
                cx={x(i)}
                cy={y(current.rate)}
                r="3"
                fill="#dcf793"
              >
                <title>
                  {dateLabel(current.date)} · {rate(current.rate)}
                </title>
              </circle>
            ),
        )}
        <text x="36" y="106">
          {dateLabel(brief.weekStart)}
        </text>
        <text x="342" y="106" textAnchor="end">
          {dateLabel(brief.end)}
        </text>
      </svg>
      <div className="legend">
        <span>{dates(brief.weekStart, brief.end)}</span>
        <span>{dates(brief.priorStart, brief.priorEnd)}</span>
      </div>
    </figure>
  );
}
