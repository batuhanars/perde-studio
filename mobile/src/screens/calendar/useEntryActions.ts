import { useRef, useState } from 'react';

import type { CalendarEntry } from '@shared/domain/calendarEntry';
import { AppAlert } from '../../store/alertStore';
import { MESSAGES } from '../../lib/messages';
import { useCalendarStore, type CalendarSaveError } from '../../store/calendarStore';
import { showMessage } from '../../store/messageStore';
import { CALENDAR_TEXT } from '../phone/calendar/calendarTexts';

/** Yapıldı / Geri Al ve onaylı Sil (telefon ve tablet). `onDone`: yazma başarılı. */
export function useEntryActions(entry: CalendarEntry, onDone: () => void) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<CalendarSaveError | null>(null);
  const running = useRef(false);

  async function run(write: () => Promise<CalendarSaveError | null>, success: string) {
    if (running.current) return;
    running.current = true;
    setBusy(true);
    setFailure(null);
    const result = await write();
    running.current = false;
    setBusy(false);
    setFailure(result);
    if (result !== null) return;
    showMessage(success);
    onDone();
  }

  function toggleDone() {
    const done = entry.doneAt !== null;
    void run(() => useCalendarStore.getState().setDone(entry.id, !done), done ? MESSAGES.calendarUndone : MESSAGES.calendarDone);
  }

  function confirmDelete() {
    AppAlert.alert(CALENDAR_TEXT.deleteTitle, CALENDAR_TEXT.deleteDescription, [
      { text: CALENDAR_TEXT.cancel, style: 'cancel' },
      {
        text: CALENDAR_TEXT.delete,
        style: 'destructive',
        onPress: () => void run(() => useCalendarStore.getState().remove(entry.id), MESSAGES.calendarDeleted),
      },
    ]);
  }

  return { busy, failure, toggleDone, confirmDelete };
}
