/**
 * @file Client-side navigation, service directory, and pagination controls.
 * @module components/Navigation
 *
 * Provides `queryFor` URL serialization, `ViewLink` SPA anchor navigation,
 * the responsive `Directory` sidebar/mobile drawer grouped by service category,
 * and `Pagination` controls for ranked service and daily evidence tables.
 */

import { useRef, type ReactNode } from 'react';
import type { Catalog } from '../../server/services/catalog';
import type { Period } from '../../server/services/usage';
import type { PagedBrief } from '../../server/services/pagination';

export type Destination = {
  service?: string;
  category?: string;
  period?: Period;
  page?: number;
};
export function queryFor(view: Destination) {
  const params = new URLSearchParams();
  if (view.service) params.set('service', view.service);
  else if (view.category) params.set('category', view.category);
  if (view.period === 'all') params.set('period', 'all');
  if (view.page && view.page > 1) params.set('page', String(view.page));
  return params.size ? '?' + params : '';
}
type Navigate = (view: Destination) => void;

export function ViewLink({
  view,
  navigate,
  children,
  current,
  className,
}: {
  view: Destination;
  navigate: Navigate;
  children: ReactNode;
  current?: boolean;
  className?: string;
}) {
  return (
    <a
      href={queryFor(view) || './'}
      aria-current={current ? 'page' : undefined}
      className={className}
      onClick={(e) => {
        if (e.ctrlKey || e.metaKey || e.shiftKey || e.altKey || e.button !== 0)
          return;
        e.preventDefault();
        navigate(view);
      }}
    >
      {children}
    </a>
  );
}

export function Directory({
  catalog,
  brief,
  navigate,
}: {
  catalog: Catalog;
  brief: PagedBrief;
  navigate: Navigate;
}) {
  const drawer = useRef<HTMLDialogElement>(null);
  function go(view: Destination) {
    if (drawer.current?.open) drawer.current.close();
    navigate(view);
  }
  function links() {
    return (
      <nav aria-label="Service directory" className="directory-nav">
        <ViewLink
          className="fleet-link"
          view={{ period: brief.period }}
          navigate={go}
          current={!brief.service && !brief.category}
        >
          <span className="fleet-icon" aria-hidden="true">
            ▦
          </span>{' '}
          All services{' '}
          <span className="nav-count">{brief.services.length}</span>
        </ViewLink>
        {catalog.map((group) => (
          <div className="nav-group" key={group.id}>
            <ViewLink
              className="category-link"
              view={{ category: group.id, period: brief.period }}
              navigate={go}
              current={brief.category === group.id}
            >
              {group.title}
              <span className="nav-count">{group.services.length}</span>
            </ViewLink>
            <ul>
              {group.services.map((s) => (
                <li key={s.id}>
                  <ViewLink
                    view={{ service: s.id, period: brief.period }}
                    navigate={go}
                    current={brief.service === s.id}
                  >
                    {s.title}
                  </ViewLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>
    );
  }
  return (
    <aside className="directory">
      <div className="desktop-directory">
        <h2>Service directory</h2>
        {links()}
      </div>
      <button
        className="browse-btn"
        aria-haspopup="dialog"
        onClick={() => drawer.current?.showModal()}
      >
        ☰ &nbsp; Browse services
      </button>
      <dialog className="nav-drawer" ref={drawer} aria-label="Browse services">
        <div className="dialog-top">
          <h2>Service directory</h2>
          <button onClick={() => drawer.current?.close()}>Close</button>
        </div>
        {links()}
      </dialog>
    </aside>
  );
}

export function Pagination({
  brief,
  onPage,
}: {
  brief: PagedBrief;
  onPage: (page: number) => void;
}) {
  const p = brief.pagination;
  return (
    <nav className="pager" aria-label="Table pagination">
      <span aria-live="polite">
        {p.first}–{p.last} of {p.total} {brief.service ? 'days' : 'services'}
      </span>
      <div>
        <button disabled={p.page === 1} onClick={() => onPage(p.page - 1)}>
          Previous
        </button>
        <span>
          Page {p.page} of {p.pages}
        </span>
        <button
          disabled={p.page === p.pages}
          onClick={() => onPage(p.page + 1)}
        >
          Next
        </button>
      </div>
    </nav>
  );
}
