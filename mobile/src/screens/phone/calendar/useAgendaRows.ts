import { useMemo } from 'react';

import { calendarEntrySubject, type CalendarEntry } from '@shared/domain/calendarEntry';
import type { Customer } from '@shared/domain/customer';
import { useCatalogStore } from '../../../store/catalogStore';
import { useCustomerStore } from '../../../store/customerStore';

export interface AgendaRow {
  entry: CalendarEntry;
  customer: Customer | null;
  subject: string;
}

/** Kayıtlar + müşterisi ve başlığı; `null` (bilinmiyor) olduğu gibi kalır. */
export function useAgendaRows(entries: CalendarEntry[] | null): AgendaRow[] | null {
  const brands = useCatalogStore((state) => state.brands);
  const customers = useCustomerStore((state) => state.customers);
  return useMemo(
    () =>
      entries?.map((entry) => {
        const customer = customers.find((candidate) => candidate.id === entry.customerId) ?? null;
        const brand = brands.find((candidate) => candidate.id === entry.brandId)?.name;
        return { entry, customer, subject: calendarEntrySubject(entry, customer?.name, brand) };
      }) ?? null,
    [entries, customers, brands]
  );
}
