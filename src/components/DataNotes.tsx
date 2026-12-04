/**
 * @file Data quality notes modal component.
 * @module components/DataNotes
 *
 * Renders an accessible native `<dialog>` displaying dataset coverage counts
 * and per-record ingestion notes (normalized names, deduplicated entries,
 * quarantined conflicts, missing reports, and invalid metrics).
 */

import { useEffect, useRef } from 'react';
import type { Brief } from '../../server/services/usage';
import { dateLabel, dates } from '../utils/format';

export function DataNotes({
  brief,
  close,
}: {
  brief: Brief;
  close: () => void;
}) {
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
