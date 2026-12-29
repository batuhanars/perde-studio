import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { customerOpenOrders } from '@shared/domain/archiveSearch';
import { CALENDAR_ENTRY_KIND_LABELS, type CalendarEntry } from '@shared/domain/calendarEntry';
import type { Customer } from '@shared/domain/customer';
import { AppText } from '../../../components/ui/AppText';
import { useMeasurementStore } from '../../../store/measurementStore';
import { BottomSheet } from '../BottomSheet';
import { JobContact } from '../job/JobContact';
import { JobSection } from '../job/JobSection';
import { JobRow } from '../jobs/JobRow';

export interface AgendaRow {
  entry: CalendarEntry;
  customer: Customer | null;
  subject: string;
}

/** Takvim kaydının ayrıntısı (salt okunur): tür, saat, not, adres, iletişim, müşterinin açık işleri. */
export function EntrySheet({ row, onClose }: { row: AgendaRow; onClose: () => void }) {
  const router = useRouter();
  const orders = useMeasurementStore((state) => state.orders);
  const { entry, customer, subject } = row;
  const openJobs = useMemo(() => customerOpenOrders(orders, customer?.id), [orders, customer]);

  function openJob(orderId: string) {
    onClose();
    router.push(`/orders/${orderId}/summary`);
  }

  return (
    <BottomSheet title={subject} onClose={onClose}>
      <AppText variant="subtitle">{[CALENDAR_ENTRY_KIND_LABELS[entry.kind], entry.time].filter(Boolean).join(' · ')}</AppText>
      {entry.customerId !== null && entry.title !== null && <AppText className="font-sans-bold">{entry.title}</AppText>}
      {entry.note !== null && <AppText className="rounded-xl bg-surface-alt p-3">{entry.note}</AppText>}
      {customer !== null && (
        <>
          {customer.address !== null && <AppText variant="subtitle">{customer.address}</AppText>}
          <JobContact customer={customer} />
          {openJobs.length > 0 && (
            <JobSection title="Açık işler">
              <View className="gap-2">
                {openJobs.map((order) => (
                  <JobRow key={order.id} order={order} customerName={customer.name} onPress={() => openJob(order.id)} />
                ))}
              </View>
            </JobSection>
          )}
        </>
      )}
    </BottomSheet>
  );
}
