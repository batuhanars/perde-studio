import { useRouter } from 'expo-router';
import { useDeferredValue, useState } from 'react';
import { FlatList, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { OrderResult } from '@shared/domain/archiveSearch';
import type { Customer } from '@shared/domain/customer';
import { useKeyboardReveal } from '../../../components/shared/useKeyboardReveal';
import { AppText } from '../../../components/ui/AppText';
import { MESSAGES } from '../../../lib/messages';
import { withCustomerMessage } from '../../../store/actionMessages';
import { useAccountReadOnly } from '../../../store/authStore';
import { unarchiveCustomer } from '../../../store/restoreFromArchive';
import { withBottomInset } from '../../../theme/layout';
import { SearchField } from '../../customers/components/CustomerSearchParts';
import { useArchiveSearch } from '../../customers/useArchiveSearch';
import { JobRow } from '../jobs/JobRow';
import { ProductChip } from '../measure/product/ProductChip';
import { PhoneHeader } from '../PhoneHeader';
import { ArchivedCustomerRow } from './ArchivedCustomerRow';

type ArchiveTab = 'jobs' | 'customers';
type ListItem = { kind: 'job'; job: OrderResult } | { kind: 'customer'; customer: Customer };

const itemKey = (item: ListItem) => (item.kind === 'job' ? item.job.order.id : item.customer.id);

/** Telefonun Arşiv sayfası (Ayarlar > Arşiv): işler salt okunur açılır, müşteri buradan geri alınır. */
export function PhoneArchiveScreen() {
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const { keyboardHeight } = useKeyboardReveal();
  const readOnly = useAccountReadOnly();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<ArchiveTab>('jobs');
  const deferredQuery = useDeferredValue(query);
  const { orders, result } = useArchiveSearch('archived', deferredQuery, null);

  const items: ListItem[] =
    tab === 'jobs'
      ? result.orders.map((job) => ({ kind: 'job', job }))
      : result.customers.map((customer) => ({ kind: 'customer', customer }));
  const emptyText =
    deferredQuery.trim() !== '' ? 'Bu aramaya uyan kayıt yok.' : tab === 'jobs' ? 'Arşivde iş yok.' : 'Arşivde müşteri yok.';

  return (
    <View className="flex-1 bg-surface" style={{ paddingBottom: keyboardHeight }}>
      <PhoneHeader title="Arşiv" onBack={() => router.back()} />
      <View className="gap-3 px-4 pb-3">
        <SearchField query={query} onQueryChange={setQuery} placeholder="Ad, telefon veya iş numarası ara" />
        <View className="flex-row gap-2">
          <ProductChip label={`İşler · ${result.orders.length}`} on={tab === 'jobs'} onPress={() => setTab('jobs')} />
          <ProductChip label={`Müşteriler · ${result.customers.length}`} on={tab === 'customers'} onPress={() => setTab('customers')} />
        </View>
      </View>
      <FlatList
        data={items}
        keyExtractor={itemKey}
        keyboardShouldPersistTaps="handled"
        style={{ flex: 1 }}
        contentContainerStyle={{ gap: 10, paddingHorizontal: 16, paddingBottom: withBottomInset(16, bottom) }}
        ListEmptyComponent={
          <AppText variant="subtitle" className="mt-8 text-center">
            {emptyText}
          </AppText>
        }
        renderItem={({ item }) =>
          item.kind === 'job' ? (
            <JobRow
              order={item.job.order}
              customerName={item.job.customer?.name ?? '—'}
              onPress={() => router.push(`/orders/${item.job.order.id}/summary`)}
            />
          ) : (
            <ArchivedCustomerRow
              customer={item.customer}
              jobCount={orders.filter((order) => order.customerId === item.customer.id).length}
              onRestore={
                readOnly
                  ? undefined
                  : () => withCustomerMessage(MESSAGES.customerRestored, () => unarchiveCustomer(item.customer.id))
              }
            />
          )
        }
      />
    </View>
  );
}
