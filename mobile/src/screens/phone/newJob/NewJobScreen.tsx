import { useRouter } from 'expo-router';
import { useMemo, useRef } from 'react';
import { View } from 'react-native';

import { activeOrders, isOrderOpen } from '@shared/domain/order';
import { BackButton } from '../../../components/shared/BackButton';
import { AppText } from '../../../components/ui/AppText';
import { useMeasurementStore } from '../../../store/measurementStore';
import { CustomerList } from './CustomerList';
import { confirmNewJob, startJobForNewCustomer } from './newJob';

/** Yeni İş: müşteri seç ya da ekle, iş açılır, doğrudan ölçüye geçilir. */
export function NewJobScreen() {
  const router = useRouter();
  const orders = useMeasurementStore((state) => state.orders);
  // Çift dokunma ikinci iş açmasın.
  const opened = useRef(false);
  const openCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const order of activeOrders(orders)) {
      if (isOrderOpen(order)) counts.set(order.customerId, (counts.get(order.customerId) ?? 0) + 1);
    }
    return counts;
  }, [orders]);

  function goToMeasure(orderId: string) {
    if (opened.current) return;
    opened.current = true;
    router.replace(`/orders/${orderId}/measurement`);
  }

  return (
    <View className="flex-1 bg-surface">
      <View className="flex-row items-center gap-3 border-b border-line bg-white px-3 py-2">
        <BackButton onPress={() => router.back()} />
        <View className="flex-1">
          <AppText variant="title" className="text-[20px]">
            Yeni İş
          </AppText>
          <AppText variant="subtitle">Müşteri seçin ya da ekleyin</AppText>
        </View>
      </View>
      <CustomerList
        onPick={(customer) => confirmNewJob(customer, goToMeasure)}
        createLabel="Kaydet ve İş Aç"
        onCreate={(input) => {
          const orderId = startJobForNewCustomer(input);
          if (orderId === null) return false;
          goToMeasure(orderId);
          return true;
        }}
        trailing={(customer) => {
          const openJobs = openCounts.get(customer.id) ?? 0;
          return openJobs > 0 ? <AppText className="font-sans-semibold text-[13px] text-primary">{`${openJobs} açık iş`}</AppText> : null;
        }}
      />
    </View>
  );
}
