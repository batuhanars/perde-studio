import { ScrollView, View } from 'react-native';

import type { DeliveryJob } from '@shared/domain/deliveryCalendar';
import { AUTH_ENABLED } from '../../remote/config';
import { AgendaList } from '../phone/calendar/AgendaList';
import { CALENDAR_TEXT } from '../phone/calendar/calendarTexts';
import { DeliveryList } from '../phone/calendar/DeliveryList';
import type { AgendaRow } from '../phone/calendar/useAgendaRows';
import { JobSection } from '../phone/job/JobSection';
import { PhoneButton } from '../phone/PhoneButton';
import { dayTitle } from '../phone/today/todayText';

interface DayPanelProps {
  day: string;
  jobs: readonly DeliveryJob[];
  rows: AgendaRow[] | null;
  error: 'network' | 'unknown' | null;
  fetchedAt: string | undefined;
  writable: boolean;
  onOpenOrder: (orderId: string) => void;
  onOpenEntry: (entryId: string) => void;
  onAdd: () => void;
  onRetry: () => void;
}

/** Seçili günün teslimleri ve kayıtları; altta Yeni Kayıt. Girişsiz derlemede yalnız teslimler. */
export function DayPanel({ day, jobs, rows, error, fetchedAt, writable, onOpenOrder, onOpenEntry, onAdd, onRetry }: DayPanelProps) {
  return (
    <View className="flex-1 overflow-hidden rounded-[14px] border border-line bg-white">
      <ScrollView contentContainerStyle={{ gap: 20, padding: 16 }}>
        {jobs.length > 0 && (
          <JobSection title="Teslimler">
            <DeliveryList jobs={jobs} onOpen={onOpenOrder} />
          </JobSection>
        )}
        <JobSection title={dayTitle(day)}>
          {AUTH_ENABLED && (
            <AgendaList rows={rows} error={error} fetchedAt={fetchedAt} emptyText="Kayıt yok." onOpen={onOpenEntry} onRetry={onRetry} />
          )}
        </JobSection>
      </ScrollView>
      {writable && (
        <View className="border-t border-line p-3">
          <PhoneButton icon="addAppointment" label={CALENDAR_TEXT.newEntry} onPress={onAdd} />
        </View>
      )}
    </View>
  );
}
