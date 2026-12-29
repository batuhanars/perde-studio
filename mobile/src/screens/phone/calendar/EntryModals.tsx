import { EntryFormSheet } from './EntryFormSheet';
import { EntrySheet } from './EntrySheet';
import type { AgendaRow } from './useAgendaRows';

/** Açık takvim penceresi: kaydın ayrıntısı ya da form. */
export type EntryModal = { view: 'detail'; id: string } | { view: 'form'; entry: AgendaRow['entry'] | null; day: string } | null;

interface EntryModalsProps {
  modal: EntryModal;
  rows: AgendaRow[] | null;
  onChange: (modal: EntryModal) => void;
  /** Form kaydedilince (yeni gün seçilsin diye). */
  onSaved?: (day: string) => void;
}

export function EntryModals({ modal, rows, onChange, onSaved }: EntryModalsProps) {
  if (modal === null) return null;
  const close = () => onChange(null);

  if (modal.view === 'form') {
    return (
      <EntryFormSheet
        entry={modal.entry}
        day={modal.day}
        onClose={close}
        onSaved={(day) => {
          close();
          onSaved?.(day);
        }}
      />
    );
  }
  const row = rows?.find((candidate) => candidate.entry.id === modal.id);
  if (row === undefined) return null;
  return <EntrySheet row={row} onClose={close} onEdit={() => onChange({ view: 'form', entry: row.entry, day: row.entry.day })} />;
}
