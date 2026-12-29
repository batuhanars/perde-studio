import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { View } from 'react-native';

import { customerOpenOrders } from '@shared/domain/archiveSearch';
import { CALENDAR_ENTRY_KIND_LABELS } from '@shared/domain/calendarEntry';
import { AppText } from '../../../components/ui/AppText';
import { useMeasurementStore } from '../../../store/measurementStore';
import { BottomSheet } from '../BottomSheet';
import { JobContact } from '../job/JobContact';
import { JobSection } from '../job/JobSection';
import { JobRow } from '../jobs/JobRow';
import { EntryActions } from './EntryActions';
import type { AgendaRow } from './useAgendaRows';
import { useCalendarWritable } from './useCalendarWritable';

interface EntrySheetProps {
  row: AgendaRow;
  onClose: () => void;
  onEdit: () => void;
}

/** Takvim kaydının ayrıntısı: tür, saat, not, adres, iletişim, açık işler ve (yazabilen hesapta) eylemler. */
export function EntrySheet({ row, onClose, onEdit }: EntrySheetProps) {
  const writable = useCalendarWritable();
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
      {writable && <EntryActions entry={entry} onEdit={onEdit} onDone={onClose} />}
    </BottomSheet>
  );
}
