import { View } from 'react-native';

import { isAppointment, type CalendarEntry } from '@shared/domain/calendarEntry';
import { AppText } from '../../../components/ui/AppText';
import { useEntryActions } from '../../calendar/useEntryActions';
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
  const { busy, failure, toggleDone, confirmDelete } = useEntryActions(entry, onDone);
  const done = entry.doneAt !== null;

  return (
    <View className="gap-2 border-t border-line pt-3">
      <PhoneButton
        label={done ? CALENDAR_TEXT.markUndone : CALENDAR_TEXT.markDone}
        disabled={busy}
        onPress={toggleDone}
      />
      {isAppointment(entry.kind) && <PhoneButton label={CALENDAR_TEXT.edit} tone="outline" disabled={busy} onPress={onEdit} />}
      <PhoneButton label={CALENDAR_TEXT.delete} tone="danger" disabled={busy} onPress={confirmDelete} />
      {failure !== null && <AppText className="font-sans-semibold text-[14px] text-danger-fg">{CALENDAR_ERROR_TEXT[failure]}</AppText>}
    </View>
  );
}
