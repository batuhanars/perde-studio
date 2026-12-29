import { CALENDAR_ENTRY_KIND_LABELS } from '@shared/domain/calendarEntry';
import { FormModal } from '../../components/shared/FormModal';
import { AppText } from '../../components/ui/AppText';
import { CALENDAR_TEXT } from '../phone/calendar/calendarTexts';
import { dayTitle } from '../phone/today/todayText';
import type { AgendaRow } from '../phone/calendar/useAgendaRows';

/** Salt okunur hesapta kaydın ayrıntısı: yazan düğme yok. */
export function EntryDetailModal({ row, onClose }: { row: AgendaRow; onClose: () => void }) {
  const { entry, customer, subject } = row;
  return (
    <FormModal visible title={CALENDAR_TEXT.editTitle} onClose={onClose} canSave={false}>
      <AppText className="font-sans-bold text-[18px]">{`${CALENDAR_ENTRY_KIND_LABELS[entry.kind]} · ${subject}`}</AppText>
      <AppText>{entry.time === null ? dayTitle(entry.day) : `${dayTitle(entry.day)}, ${entry.time}`}</AppText>
      {customer !== null && <AppText>{customer.phone ?? CALENDAR_TEXT.noPhone}</AppText>}
      {customer !== null && <AppText>{customer.address ?? CALENDAR_TEXT.noAddress}</AppText>}
      {entry.note !== null && <AppText className="rounded-xl bg-surface-alt p-3">{entry.note}</AppText>}
    </FormModal>
  );
}
