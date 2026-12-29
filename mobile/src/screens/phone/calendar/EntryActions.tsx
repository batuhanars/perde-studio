import { useRef, useState } from 'react';
import { Alert, View } from 'react-native';

import { isAppointment, type CalendarEntry } from '@shared/domain/calendarEntry';
import { AppText } from '../../../components/ui/AppText';
import { useCalendarStore, type CalendarSaveError } from '../../../store/calendarStore';
import { PhoneButton } from '../PhoneButton';
import { CALENDAR_ERROR_TEXT, CALENDAR_TEXT } from './calendarTexts';

interface EntryActionsProps {
  entry: CalendarEntry;
  onEdit: () => void;
  /** Yazma başarılı: pencere kapanır. */
  onDone: () => void;
}

/** Yapıldı / Geri Al, Düzenle (yalnız ölçü ve montaj), Sil (onaylı). Hata pencerede durur. */
export function EntryActions({ entry, onEdit, onDone }: EntryActionsProps) {
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<CalendarSaveError | null>(null);
  const running = useRef(false);
  const done = entry.doneAt !== null;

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

  return (
    <View className="gap-2 border-t border-line pt-3">
      <PhoneButton
        label={done ? CALENDAR_TEXT.markUndone : CALENDAR_TEXT.markDone}
        disabled={busy}
        onPress={() =>
          void run(() => useCalendarStore.getState().setDone(entry.id, !done), done ? CALENDAR_TEXT.undoneSaved : CALENDAR_TEXT.doneSaved)
        }
      />
      {isAppointment(entry.kind) && <PhoneButton label={CALENDAR_TEXT.edit} tone="outline" disabled={busy} onPress={onEdit} />}
      <PhoneButton label={CALENDAR_TEXT.delete} tone="danger" disabled={busy} onPress={confirmDelete} />
      {failure !== null && <AppText className="font-sans-semibold text-[14px] text-danger-fg">{CALENDAR_ERROR_TEXT[failure]}</AppText>}
    </View>
  );
}
