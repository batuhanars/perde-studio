import { useRouter } from 'expo-router';
import { useCallback, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { istanbulDayKey } from '@shared/domain/accountAccess';
import { deliveryCalendar } from '@shared/domain/deliveryCalendar';
import { AUTH_ENABLED } from '../../../remote/config';
import { addDays, dayAgenda, useCalendarStore } from '../../../store/calendarStore';
import { useCustomerStore } from '../../../store/customerStore';
import { useMeasurementStore } from '../../../store/measurementStore';
import { JobSection } from '../job/JobSection';
import { PhoneButton } from '../PhoneButton';
import { PhoneHeader } from '../PhoneHeader';
import { dayTitle } from '../today/todayText';
import { AgendaList } from './AgendaList';
import { CalendarNotice } from './CalendarNotice';
import { CALENDAR_TEXT } from './calendarTexts';
import { DeliveryList } from './DeliveryList';
import { EntryModals, type EntryModal } from './EntryModals';
import { useAgendaRows } from './useAgendaRows';
import { useCalendarWritable } from './useCalendarWritable';
import { useOnFocusAndResume } from './useOnFocusAndResume';
import { mondayOf, weekDays } from './week';
import { WeekStrip } from './WeekStrip';

/** Takvim sekmesi: hafta şeridi ve seçili günün teslimleri ile randevuları. */
export function CalendarScreen() {
  const router = useRouter();
  const writable = useCalendarWritable();
  const orders = useMeasurementStore((state) => state.orders);
  const customers = useCustomerStore((state) => state.customers);
  const days = useCalendarStore((state) => state.days);
  const error = useCalendarStore((state) => state.error);
  const refresh = useCalendarStore((state) => state.refresh);
  const [today, setToday] = useState(() => istanbulDayKey(Date.now()));
  const [selected, setSelected] = useState(today);
  const [modal, setModal] = useState<EntryModal>(null);
  const [pulled, setPulled] = useState(false);
  const monday = mondayOf(selected);

  const refreshWeek = useCallback(() => refresh(monday, addDays(monday, 6)), [refresh, monday]);
  useOnFocusAndResume(
    useCallback(() => {
      setToday(istanbulDayKey(Date.now()));
      void refreshWeek();
    }, [refreshWeek])
  );

  const deliveries = useMemo(() => deliveryCalendar(orders, customers, today).byDay, [orders, customers, today]);
  const marked = useMemo(
    () => new Set(weekDays(monday).filter((day) => (deliveries[day]?.length ?? 0) > 0 || (dayAgenda(days, day)?.length ?? 0) > 0)),
    [monday, deliveries, days]
  );
  const entries = useMemo(() => dayAgenda(days, selected), [days, selected]);
  const rows = useAgendaRows(entries);
  const jobs = deliveries[selected] ?? [];
  const shift = useCallback((weeks: 1 | -1) => setSelected((day) => addDays(day, weeks * 7)), []);

  async function pull() {
    setPulled(true);
    await refreshWeek();
    setPulled(false);
  }

  return (
    <View className="flex-1 bg-surface">
      <PhoneHeader title="Takvim" />
      <WeekStrip selected={selected} today={today} marked={marked} onSelect={setSelected} onShift={shift} onToday={() => setSelected(today)} />
      <CalendarNotice />
      <ScrollView
        contentContainerStyle={{ gap: 20, padding: 16 }}
        refreshControl={<RefreshControl refreshing={pulled} onRefresh={() => void pull()} />}
      >
        {jobs.length > 0 && (
          <JobSection title="Teslimler">
            <DeliveryList jobs={jobs} onOpen={(orderId) => router.push(`/orders/${orderId}/summary`)} />
          </JobSection>
        )}
        <JobSection title={dayTitle(selected)}>
          {AUTH_ENABLED && (
            <AgendaList
              rows={rows}
              error={error}
              fetchedAt={days[selected]?.fetchedAt}
              emptyText="Randevu yok."
              onOpen={(id) => setModal({ view: 'detail', id })}
              onRetry={() => void refreshWeek()}
            />
          )}
        </JobSection>
      </ScrollView>
      {writable && (
        <View className="border-t border-line bg-white px-4 py-2">
          <PhoneButton icon="addAppointment" label={CALENDAR_TEXT.add} onPress={() => setModal({ view: 'form', entry: null, day: selected })} />
        </View>
      )}
      <EntryModals modal={modal} rows={rows} onChange={setModal} onSaved={setSelected} />
    </View>
  );
}
