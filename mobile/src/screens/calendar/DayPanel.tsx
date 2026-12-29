import { ScrollView, View } from 'react-native';

import type { DeliveryJob } from '@shared/domain/deliveryCalendar';
import { AUTH_ENABLED } from '../../remote/config';
import { AppText } from '../../components/ui/AppText';
import { AgendaSections } from '../phone/calendar/AgendaSections';
import { CALENDAR_TEXT } from '../phone/calendar/calendarTexts';
import { DeliveryList } from '../phone/calendar/DeliveryList';
import type { AgendaRow } from '../phone/calendar/useAgendaRows';
import { CollapsibleSection } from '../phone/CollapsibleSection';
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
      <ScrollView contentContainerStyle={{ gap: 8, padding: 16 }}>
        <AppText className="font-sans-bold text-[17px]">{dayTitle(day)}</AppText>
        {AUTH_ENABLED && (
          <AgendaSections
            scope="calendar"
            rows={rows}
            error={error}
            fetchedAt={fetchedAt}
            emptyText="Kayıt yok."
            onOpen={onOpenEntry}
            onRetry={onRetry}
          />
        )}
        {jobs.length > 0 && (
          <CollapsibleSection id="calendar.deliveries" title="Teslimler" count={jobs.length}>
            <DeliveryList jobs={jobs} onOpen={onOpenOrder} />
          </CollapsibleSection>
        )}
      </ScrollView>
      {writable && (
        <View className="border-t border-line p-3">
          <PhoneButton icon="addAppointment" label={CALENDAR_TEXT.newEntry} onPress={onAdd} />
        </View>
      )}
    </View>
  );
}
