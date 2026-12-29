import { useRef, useState } from 'react';
import { Alert } from 'react-native';

import type { CalendarEntry } from '@shared/domain/calendarEntry';
import { useCalendarStore, type CalendarSaveError } from '../../store/calendarStore';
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
    useCalendarStore.getState().setNotice(success);
    onDone();
  }

  function toggleDone() {
    const done = entry.doneAt !== null;
    void run(() => useCalendarStore.getState().setDone(entry.id, !done), done ? CALENDAR_TEXT.undoneSaved : CALENDAR_TEXT.doneSaved);
  }

  function confirmDelete() {
    Alert.alert(CALENDAR_TEXT.deleteTitle, CALENDAR_TEXT.deleteDescription, [
      { text: CALENDAR_TEXT.cancel, style: 'cancel' },
      {
        text: CALENDAR_TEXT.delete,
        style: 'destructive',
        onPress: () => void run(() => useCalendarStore.getState().remove(entry.id), CALENDAR_TEXT.deleted),
      },
    ]);
  }

  return { busy, failure, toggleDone, confirmDelete };
}
