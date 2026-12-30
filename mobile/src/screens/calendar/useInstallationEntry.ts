import { useEffect, useMemo, useState } from 'react';

import { istanbulDayKey } from '@shared/domain/accountAccess';
import { installationEntryTime, installationJobs } from '@shared/domain/installation';
import { useCalendarStore } from '../../store/calendarStore';
import { useCustomerStore } from '../../store/customerStore';
import { useEditHolder, useEditHoldStore } from '../../store/editHoldStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { CALENDAR_TEXT } from '../phone/calendar/calendarTexts';

interface InstallationEntryInput {
  customerId: string | null;
  day: string;
  time: string | null;
  onSaved: (day: string) => void;
}

/**
 * Takvimden montaj (TM1): kayıt açılmaz, seçilen işin montaj günü ve saati yazılır (iş özetindeki yol; internetsiz
 * de çalışır). Başka cihaz düzenliyorsa kaydedilmez.
 */
export function useInstallationEntry({ customerId, day, time, onSaved }: InstallationEntryInput) {
  const orders = useMeasurementStore((state) => state.orders);
  const customer = useCustomerStore((state) => state.customers.find((candidate) => candidate.id === customerId));
  const jobs = useMemo(
    () => (customer === undefined ? [] : installationJobs(orders, customer, istanbulDayKey(Date.now()))),
    [orders, customer]
  );
  const [chosen, setChosen] = useState<string | null>(null);
  // Tek iş varsa seçili gelir.
  const selected = jobs.find((job) => job.orderId === chosen) ?? (jobs.length === 1 ? jobs[0] : null);
  const orderId = selected?.orderId ?? null;
  const [timeTouched, setTimeTouched] = useState(false);
  const entryTime = installationEntryTime(time, timeTouched, selected);
  const held = useEditHolder(orderId ?? '') !== null;

  // Tutuşu almadan kimde olduğunu sorar.
  useEffect(() => {
    if (orderId !== null) void useEditHoldStore.getState().peek(orderId);
  }, [orderId]);

  function save() {
    if (orderId === null || held) return;
    useMeasurementStore.getState().setInstallationDay(orderId, day, entryTime);
    useCalendarStore.getState().setNotice(CALENDAR_TEXT.installationSaved);
    onSaved(day);
  }

  return {
    customer,
    jobs,
    selected,
    select: setChosen,
    time: entryTime,
    touchTime: () => setTimeTouched(true),
    canSave: orderId !== null && !held,
    save,
  };
}
