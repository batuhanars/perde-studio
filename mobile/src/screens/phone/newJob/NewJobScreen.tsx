import { useRouter } from 'expo-router';
import { useDeferredValue, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { activeCustomers, compareCustomersNewestFirst, matchesCustomerSearch, matchesPhoneQuery } from '@shared/domain/customer';
import { activeOrders, isOrderOpen } from '@shared/domain/order';
import { BackButton } from '../../../components/shared/BackButton';
import { AppText } from '../../../components/ui/AppText';
import { useCustomerStore } from '../../../store/customerStore';
import { useMeasurementStore } from '../../../store/measurementStore';
import { withBottomInset } from '../../../theme/layout';
import { SearchField } from '../../customers/components/CustomerSearchParts';
import { PhoneButton } from '../PhoneButton';
import { confirmNewJob, startJobForNewCustomer } from './newJob';
import { NewCustomerSheet } from './NewCustomerSheet';

/** Yeni İş: müşteri seç ya da ekle, iş açılır, doğrudan ölçüye geçilir. */
export function NewJobScreen() {
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const customers = useCustomerStore((state) => state.customers);
  const orders = useMeasurementStore((state) => state.orders);
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const [adding, setAdding] = useState(false);
  // Çift dokunma ikinci iş açmasın.
  const opened = useRef(false);

  const rows = useMemo(
    () =>
      activeCustomers(customers)
        .filter((customer) => matchesCustomerSearch(customer, deferred))
        .sort(compareCustomersNewestFirst),
    [customers, deferred]
  );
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

  const text = query.trim();
  const looksLikePhone = matchesPhoneQuery(text, text);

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
      <View className="gap-3 px-4 py-3">
        <SearchField query={query} onQueryChange={setQuery} placeholder="Müşteri adı veya telefon ara" />
        <PhoneButton label="Yeni Müşteri" tone="outline" onPress={() => setAdding(true)} />
      </View>
      <FlatList
        data={rows}
        keyExtractor={(customer) => customer.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 10, paddingHorizontal: 16, paddingBottom: withBottomInset(16, bottom) }}
        renderItem={({ item }) => {
          const openJobs = openCounts.get(item.id) ?? 0;
          return (
            <Pressable
              onPress={() => confirmNewJob(item, goToMeasure)}
              accessibilityRole="button"
              className="flex-row items-center gap-3 rounded-xl border border-line bg-white p-3.5"
            >
              <View className="flex-1">
                <AppText numberOfLines={1} className="font-sans-bold text-[17px]">
                  {item.name}
                </AppText>
                <AppText className="font-sans-medium text-[14px] text-text-muted">{item.phone ?? '—'}</AppText>
              </View>
              {openJobs > 0 && <AppText className="font-sans-semibold text-[13px] text-primary">{`${openJobs} açık iş`}</AppText>}
            </Pressable>
          );
        }}
        ListEmptyComponent={
          <AppText variant="subtitle" className="mt-6 text-center">
            {text === ''
              ? 'Henüz müşteri yok. Yukarıdan ilk müşterinizi ekleyin.'
              : 'Bu aramaya uyan müşteri yok. Yeni Müşteri ile ekleyebilirsiniz.'}
          </AppText>
        }
      />
      {adding && (
        <NewCustomerSheet
          initialName={looksLikePhone ? '' : text}
          initialPhone={looksLikePhone ? text : ''}
          onClose={() => setAdding(false)}
          onSubmit={(input) => {
            const orderId = startJobForNewCustomer(input);
            if (orderId === null) return;
            setAdding(false);
            goToMeasure(orderId);
          }}
        />
      )}
    </View>
  );
}
