import { useRef, useState } from 'react';

import { normalizeCalendarEntry, type CalendarEntry, type CalendarEntryInput } from '@shared/domain/calendarEntry';
import { newId } from '@shared/lib/id';
import { useCalendarStore, type CalendarSaveError } from '../../store/calendarStore';
import { CALENDAR_TEXT } from '../phone/calendar/calendarTexts';
import { MESSAGES } from '../../lib/messages';
import { showMessage } from '../../store/messageStore';

interface EntryFormInput {
  /** `null` = yeni kayıt. */
  entry: CalendarEntry | null;
  /** Yeni kaydın günü. */
  day: string;
  onSaved: (day: string) => void;
}

/** Takvim kaydı formunun durumu ve gönderimi (telefon ve tablet). Hata formu kapatmaz. */
export function useEntryForm({ entry, day, onSaved }: EntryFormInput) {
  // Kimlik form açılırken üretilir: yanıtı kaybolan gönderim tekrarlanınca ikinci kayıt açılmaz.
  const [id] = useState(() => entry?.id ?? newId());
  const [form, setForm] = useState<CalendarEntryInput>(() => ({
    kind: entry?.kind ?? 'measure',
    day: entry?.day ?? day,
    time: entry?.time ?? null,
    customerId: entry?.customerId ?? null,
    brandId: entry?.brandId ?? null,
    title: entry?.title ?? null,
    note: entry?.note ?? null,
  }));
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<CalendarSaveError | null>(null);
  const running = useRef(false);
  const clean = normalizeCalendarEntry(form);
  const update = (patch: Partial<CalendarEntryInput>) => setForm((current) => ({ ...current, ...patch }));

  async function submit() {
    if (clean === null || running.current) return;
    running.current = true;
    setBusy(true);
    setFailure(null);
    const result = await useCalendarStore.getState().save(id, clean);
    running.current = false;
    setBusy(false);
    setFailure(result);
    if (result !== null) return;
    showMessage(entry === null ? MESSAGES.calendarAdded : MESSAGES.calendarSaved);
    onSaved(clean.day);
  }

  return { form, update, clean, busy, failure, submit };
}
