import { useCallback, useMemo, useState } from 'react';

import { istanbulDayKey } from '@shared/domain/accountAccess';
import { deliveryCalendar, monthGridDays, shiftMonth } from '@shared/domain/deliveryCalendar';
import { dayAgenda, useCalendarStore } from '../../store/calendarStore';
import { useCatalogStore } from '../../store/catalogStore';
import { useCustomerStore } from '../../store/customerStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { useOnFocusAndResume } from '../phone/calendar/useOnFocusAndResume';
import { daySelectionFor, type MonthCellItem, monthCellItems } from './monthItems';

/** Tablet takviminin ay durumu: görünen ay, seçili gün, hücre satırları; ay (en çok 42 gün) açılışta okunur. */
export function useCalendarMonth() {
  const orders = useMeasurementStore((state) => state.orders);
  const customers = useCustomerStore((state) => state.customers);
  const brands = useCatalogStore((state) => state.brands);
  const stored = useCalendarStore((state) => state.days);
  const refresh = useCalendarStore((state) => state.refresh);
  const [today, setToday] = useState(() => istanbulDayKey(Date.now()));
  const [selected, setSelected] = useState(today);
  const month = selected.slice(0, 7);
  const days = useMemo(() => monthGridDays(month), [month]);

  const refreshMonth = useCallback(() => refresh(days[0], days[days.length - 1]), [refresh, days]);
  useOnFocusAndResume(
    useCallback(() => {
      setToday(istanbulDayKey(Date.now()));
      void refreshMonth();
    }, [refreshMonth])
  );

  const { byDay: deliveries, installationsByDay } = useMemo(() => deliveryCalendar(orders, customers, today), [orders, customers, today]);
  const itemsByDay = useMemo(() => {
    const customerNames = new Map(customers.map((customer) => [customer.id, customer.name]));
    const brandNames = new Map(brands.map((brand) => [brand.id, brand.name]));
    return Object.fromEntries(
      days.map((day): [string, MonthCellItem[]] => [
        day,
        monthCellItems(deliveries[day] ?? [], dayAgenda(stored, day) ?? [], customerNames, brandNames, installationsByDay[day]),
      ])
    );
  }, [days, deliveries, installationsByDay, stored, customers, brands]);
  const entries = useMemo(() => dayAgenda(stored, selected), [stored, selected]);

  const inMonth = (list: Readonly<Record<string, readonly unknown[]>>) =>
    days.filter((day) => day.startsWith(month)).reduce((sum, day) => sum + (list[day]?.length ?? 0), 0);

  return {
    today,
    month,
    days,
    selected,
    select: setSelected,
    shift: (by: 1 | -1) => setSelected(daySelectionFor(shiftMonth(month, by), today)),
    refreshMonth,
    itemsByDay,
    entries,
    fetchedAt: stored[selected]?.fetchedAt,
    jobs: deliveries[selected] ?? [],
    installations: installationsByDay[selected] ?? [],
    deliveryCount: inMonth(deliveries),
    installationCount: inMonth(installationsByDay),
    entryCount: days.filter((day) => day.startsWith(month)).reduce((sum, day) => sum + (stored[day]?.entries.length ?? 0), 0),
  };
}
