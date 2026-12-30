import { useLocalSearchParams, useRouter } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';

import { istanbulDayKey } from '@shared/domain/accountAccess';
import { deliveryCalendar } from '@shared/domain/deliveryCalendar';
import { AUTH_ENABLED } from '../../../remote/config';
import { addDays, dayAgenda, useCalendarStore } from '../../../store/calendarStore';
import { useCustomerStore } from '../../../store/customerStore';
import { useMeasurementStore } from '../../../store/measurementStore';
import { AppText } from '../../../components/ui/AppText';
import { CollapsibleSection } from '../CollapsibleSection';
import { PhoneButton } from '../PhoneButton';
import { PhoneHeader } from '../PhoneHeader';
import { dayTitle } from '../today/todayText';
import { AgendaSections } from './AgendaSections';
import { CalendarNotice } from './CalendarNotice';
import { CALENDAR_TEXT } from './calendarTexts';
import { DeliveryList } from './DeliveryList';
import { EntryModals, type EntryModal } from './EntryModals';
import { useAgendaRows } from './useAgendaRows';
import { useCalendarWritable } from './useCalendarWritable';
import { useOnFocusAndResume } from './useOnFocusAndResume';
import { mondayOf } from './week';
import { WeekStrip } from './WeekStrip';

/** Takvim sekmesi: hafta şeridi ve seçili günün montajları, teslimleri ve randevuları. */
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

  // Komşu haftalar da okunur: şerit kayarken noktalar hazır olsun.
  const refreshWeek = useCallback(() => refresh(addDays(monday, -7), addDays(monday, 13)), [refresh, monday]);
  useOnFocusAndResume(
    useCallback(() => {
      setToday(istanbulDayKey(Date.now()));
      void refreshWeek();
    }, [refreshWeek])
  );

  const { byDay: deliveries, installationsByDay } = useMemo(() => deliveryCalendar(orders, customers, today), [orders, customers, today]);
  const isMarked = useCallback(
    (day: string) =>
      (deliveries[day]?.length ?? 0) > 0 || (installationsByDay[day]?.length ?? 0) > 0 || (days[day]?.entries.length ?? 0) > 0,
    [deliveries, installationsByDay, days]
  );
  const entries = useMemo(() => dayAgenda(days, selected), [days, selected]);
  const rows = useAgendaRows(entries);
  const jobs = deliveries[selected] ?? [];
  const installations = installationsByDay[selected] ?? [];
  const openJob = (orderId: string) => router.push(`/orders/${orderId}/summary`);

  // Bildirimden gelen `?day=&entry=` (tablet takvimiyle aynı): gün seçilir, kayıt görününce açılır, parametre silinir.
  const params = useLocalSearchParams<{ day?: string; entry?: string }>();
  useEffect(() => {
    if (params.day === undefined) return;
    setSelected(params.day);
    if (params.entry === undefined) router.setParams({ day: undefined });
    else void useCalendarStore.getState().refresh(params.day, params.day); // yeni girilmiş kayıt listede olmayabilir
  }, [params.day, params.entry, router]);
  useEffect(() => {
    if (!rows?.some((row) => row.entry.id === params.entry)) return;
    setModal({ view: 'detail', id: params.entry as string });
    router.setParams({ entry: undefined, day: undefined });
  }, [rows, params.entry, router]);

  async function pull() {
    setPulled(true);
    await refreshWeek();
    setPulled(false);
  }

  return (
    <View className="flex-1 bg-surface">
      <PhoneHeader title="Takvim" />
      <WeekStrip selected={selected} today={today} isMarked={isMarked} onSelect={setSelected} />
      <CalendarNotice />
      <ScrollView
        contentContainerStyle={{ gap: 8, padding: 16 }}
        refreshControl={<RefreshControl refreshing={pulled} onRefresh={() => void pull()} />}
      >
        {writable && (
          <PhoneButton label={`+ ${CALENDAR_TEXT.add}`} tone="dashed" onPress={() => setModal({ view: 'form', entry: null, day: selected })} />
        )}
        <AppText className="pt-2 font-sans-bold text-[17px]">{dayTitle(selected)}</AppText>
        {installations.length > 0 && (
          <CollapsibleSection id="calendar.installations" title="Montajlar" count={installations.length}>
            <DeliveryList jobs={installations} onOpen={openJob} installation={{ due: selected <= today }} />
          </CollapsibleSection>
        )}
        {AUTH_ENABLED && (
          <AgendaSections
            scope="calendar"
            rows={rows}
            error={error}
            fetchedAt={days[selected]?.fetchedAt}
            emptyText="Randevu yok."
            onOpen={(id) => setModal({ view: 'detail', id })}
            onRetry={() => void refreshWeek()}
          />
        )}
        {jobs.length > 0 && (
          <CollapsibleSection id="calendar.deliveries" title="Teslimler" count={jobs.length}>
            <DeliveryList jobs={jobs} onOpen={openJob} />
          </CollapsibleSection>
        )}
      </ScrollView>
      <EntryModals modal={modal} rows={rows} onChange={setModal} onSaved={setSelected} />
    </View>
  );
}
