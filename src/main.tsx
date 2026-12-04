import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Brief, Period } from '../server/usage';
import { dateLabel, dates } from './format';
import { DailyTable, Focus, Metrics, ServiceTable } from './Overview';
import './style.css';

function DataNotes({ brief, close }: { brief: Brief; close: () => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dialog.current?.showModal();
  }, []);
  return (
    <dialog ref={dialog} onClose={close} aria-labelledby="notes-title">
      <div className="dialog-top">
        <h2 id="notes-title">Data notes</h2>
        <button autoFocus onClick={() => dialog.current?.close()}>
          Close
        </button>
      </div>
      <p>
        Entire dataset · {dates(brief.first, brief.end)}. {brief.acceptedCount}{' '}
        daily reports included from {brief.rawCount} raw records.
      </p>
      <ul className="notes">
        {brief.notes.map((note, i) => (
          <li key={i}>
            <strong>
              {dateLabel(note.date)} · {note.service}
            </strong>
            <span>{note.message}</span>
          </li>
        ))}
      </ul>
    </dialog>
  );
}

function App() {
  const [query, setQuery] = useState(window.location.search);
  const [brief, setBrief] = useState<Brief | null>(null);
  const [failure, setFailure] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [loading, setLoading] = useState(true);
  const [notesOpen, setNotesOpen] = useState(false);
  useEffect(() => {
    const back = () => setQuery(window.location.search);
    window.addEventListener('popstate', back);
    return () => window.removeEventListener('popstate', back);
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setFailure('');
    async function load() {
      try {
        const response = await fetch('/api/usage' + query, {
          signal: controller.signal,
        });
        if (!response.ok)
          throw new Error(
            (await response.json()).error ?? 'Could not load the brief.',
          );
        const next: Brief = await response.json();
        if (!controller.signal.aborted) setBrief(next);
      } catch (error) {
        if (!controller.signal.aborted)
          setFailure(
            error instanceof Error
              ? error.message
              : 'Could not load the brief.',
          );
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    }
    void load();
    return () => controller.abort();
  }, [query, attempt]);
  function navigate(service: string | null, period: Period = 'week') {
    const params = new URLSearchParams();
    if (service) params.set('service', service);
    if (period !== 'week') params.set('period', period);
    const next = params.size ? '?' + params : '';
    if (window.location.search !== next) {
      window.history.pushState(null, '', window.location.pathname + next);
      setQuery(next);
    }
  }
  const select = (name: string) => {
    navigate(name, brief?.period);
    window.scrollTo({ top: 0 });
  };
  return (
    <>
      <header className="top">
        <div className="wrap top-in">
          <a className="brand" href="./">
            <img src="/pulse.svg" alt="" width="35" height="35" />
            Service Pulse
          </a>
          <span className="workspace">Operations workspace</span>
          <button
            className="notes-btn"
            disabled={!brief}
            onClick={() => setNotesOpen(true)}
          >
            <span aria-hidden="true">ⓘ</span> Data notes
          </button>
        </div>
      </header>
      <main className="wrap" aria-busy={loading}>
        <div className="intro">
          <div>
            {brief && (
              <p className="snapshot">
                <span aria-hidden="true" />
                Snapshot · {dateLabel(brief.end, true)}
              </p>
            )}
            <h1>Morning brief</h1>
          </div>
          {brief && !failure && (
            <div className="controls">
              <div
                className="period"
                role="group"
                aria-label="Reporting period"
              >
                {(['week', 'all'] as const).map((p) => (
                  <button
                    key={p}
                    aria-pressed={brief.period === p}
                    onClick={() => navigate(brief.service, p)}
                  >
                    {p === 'week' ? 'Last 7 days' : 'All 30 days'}
                  </button>
                ))}
              </div>
              <label className="service-filter">
                <span className="sr">Filter by service</span>
                <select
                  value={brief.service ?? ''}
                  onChange={(e) =>
                    navigate(e.target.value || null, brief.period)
                  }
                >
                  <option value="">All services</option>
                  {brief.services.map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </label>
            </div>
          )}
        </div>
        <div className="sr" role="status">
          {loading
            ? 'Loading usage data'
            : brief && !failure
              ? 'Showing ' +
                (brief.service ?? 'all services') +
                ', ' +
                dates(brief.start, brief.end)
              : ''}
        </div>
        {failure ? (
          <section className="state" role="alert">
            <h2>Brief unavailable</h2>
            <p>{failure}</p>
            <button onClick={() => setAttempt((a) => a + 1)}>Retry</button>{' '}
            <button onClick={() => navigate(null)}>Reset filters</button>
          </section>
        ) : brief ? (
          <>
            <Focus brief={brief} select={select} />
            <div className="period-heading">
              <h2>{brief.service ? brief.service : 'Fleet'} totals</h2>
              <span>{dates(brief.start, brief.end)}</span>
            </div>
            <Metrics brief={brief} />
            {brief.service ? (
              <DailyTable brief={brief} />
            ) : (
              <ServiceTable brief={brief} select={select} />
            )}
          </>
        ) : (
          <p className="state">Loading the morning brief…</p>
        )}
      </main>
      {brief && notesOpen && (
        <DataNotes brief={brief} close={() => setNotesOpen(false)} />
      )}
    </>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
