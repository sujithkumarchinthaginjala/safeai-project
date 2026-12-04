import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import type { Brief } from '../server/usage';
import type { Catalog } from '../server/catalog';
import type { PagedBrief } from '../server/pagination';
import { Directory, ViewLink, queryFor, type Destination } from './Navigation';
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

async function readJson<T>(path: string, signal: AbortSignal): Promise<T> {
  const response = await fetch(path, { signal });
  if (!response.ok)
    throw new Error(
      (await response.json()).error ?? 'Could not load the brief.',
    );
  return response.json();
}

function App() {
  const [query, setQuery] = useState(window.location.search);
  const [brief, setBrief] = useState<PagedBrief | null>(null);
  const catalog = useRef<Catalog | null>(null);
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
        const params = new URLSearchParams(query);
        if (!params.has('page')) params.set('page', '1');
        const [directory, next] = await Promise.all([
          catalog.current ??
            readJson<Catalog>('/api/catalog', controller.signal),
          readJson<PagedBrief>('/api/usage?' + params, controller.signal),
        ]);
        if (!controller.signal.aborted) {
          catalog.current = directory;
          const actualQuery = queryFor({
            service: next.service ?? undefined,
            category: next.category ?? undefined,
            period: next.period,
            page: next.pagination.page,
          });
          if (window.location.search === query && actualQuery !== query)
            window.history.replaceState(
              null,
              '',
              window.location.pathname + actualQuery,
            );
          setBrief(next);
        }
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
  function navigate(view: Destination) {
    const next = queryFor(view);
    if (window.location.search !== next) {
      window.history.pushState(null, '', window.location.pathname + next);
      setQuery(next);
    }
  }
  const goToScope = (view: Destination) => {
    navigate(view);
    window.scrollTo({ top: 0 });
  };
  const select = (name: string) => {
    goToScope({ service: name, period: brief?.period });
  };
  const group = catalog.current?.find(
    (g) =>
      g.id === brief?.category ||
      g.services.some((s) => s.id === brief?.service),
  );
  const service = group?.services.find((s) => s.id === brief?.service);
  const title = service?.title ?? group?.title ?? 'Morning brief';
  const focusName =
    catalog.current
      ?.flatMap((g) => g.services)
      .find((s) => s.id === brief?.focus?.name)?.title ??
    brief?.focus?.name ??
    '';
  const scope = {
    service: brief?.service ?? undefined,
    category: brief?.category ?? undefined,
  };
  const onPage = (page: number) =>
    navigate({ ...scope, period: brief?.period, page });
  useEffect(() => {
    document.title = title + ' · Service Pulse';
  }, [title]);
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
      <div className="app-layout wrap">
        {brief && catalog.current && (
          <Directory
            brief={brief}
            catalog={catalog.current}
            navigate={goToScope}
          />
        )}
        <main aria-busy={loading}>
          <div className="intro">
            <div>
              {brief && group && !failure ? (
                <nav className="crumbs" aria-label="Breadcrumb">
                  <ViewLink
                    view={{ period: brief.period }}
                    navigate={goToScope}
                  >
                    All services
                  </ViewLink>
                  <span aria-hidden="true">/</span>
                  {service ? (
                    <>
                      <ViewLink
                        view={{ category: group.id, period: brief.period }}
                        navigate={goToScope}
                      >
                        {group.title}
                      </ViewLink>
                      <span aria-hidden="true">/</span>
                      <span>Service brief</span>
                    </>
                  ) : (
                    <span>Category brief</span>
                  )}
                </nav>
              ) : (
                brief && (
                  <p className="snapshot">
                    <span aria-hidden="true" />
                    Snapshot · {dateLabel(brief.end, true)}
                  </p>
                )
              )}
              <h1>{failure ? 'Morning brief' : title}</h1>
              {brief && group && !failure && (
                <p className="scope-context">
                  {service ? (
                    <>
                      {service.purpose} · ID <code>{service.id}</code> ·{' '}
                      {service.regions.length > 1 ? 'Regions' : 'Region'}{' '}
                      {service.regions.join(', ')}
                    </>
                  ) : (
                    group.services.map((s) => s.title).join(' · ')
                  )}
                </p>
              )}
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
                      onClick={() => navigate({ ...scope, period: p })}
                    >
                      {p === 'week' ? 'Last 7 days' : 'All 30 days'}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
          <div className="sr" role="status">
            {loading
              ? 'Loading usage data'
              : brief && !failure
                ? 'Showing ' +
                  (service?.title ?? group?.title ?? 'all services') +
                  ', ' +
                  dates(brief.start, brief.end)
                : ''}
          </div>
          {failure ? (
            <section className="state" role="alert">
              <h2>Brief unavailable</h2>
              <p>{failure}</p>
              <button onClick={() => setAttempt((a) => a + 1)}>
                Retry
              </button>{' '}
              <button onClick={() => navigate({})}>Reset filters</button>
            </section>
          ) : brief ? (
            <>
              <Focus brief={brief} select={select} focusName={focusName} />
              <div className="period-heading">
                <h2>
                  {service
                    ? 'Service totals'
                    : group
                      ? 'Category totals'
                      : 'Fleet totals'}
                </h2>
                <span>
                  {dates(brief.start, brief.end)} {brief.end.slice(0, 4)}
                </span>
              </div>
              <Metrics brief={brief} />
              {brief.service ? (
                <DailyTable brief={brief} onPage={onPage} />
              ) : (
                <ServiceTable brief={brief} select={select} onPage={onPage} />
              )}
            </>
          ) : (
            <p className="state">Loading the morning brief…</p>
          )}
        </main>
      </div>
      {brief && notesOpen && (
        <DataNotes brief={brief} close={() => setNotesOpen(false)} />
      )}
    </>
  );
}
createRoot(document.getElementById('root')!).render(<App />);
