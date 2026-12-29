import { useRouter } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { FlatList, Pressable, View } from 'react-native';

import type { DateRange } from '@shared/domain/archiveSearch';
import { CUSTOMER_STATUS_FILTERS, matchesOrderStatus, type CustomerStatusFilter } from '@shared/domain/customerStatus';
import { AppText } from '../../../components/ui/AppText';
import { useAccountReadOnly } from '../../../store/authStore';
import { TOUCH } from '../../../theme/layout';
import { SearchField } from '../../customers/components/CustomerSearchParts';
import { useArchiveSearch } from '../../customers/useArchiveSearch';
import { FAB_CLEARANCE, PhoneFab } from '../PhoneFab';
import { PhoneHeader } from '../PhoneHeader';
import { useScrollCompact } from '../useScrollCompact';
import { JobRow } from './JobRow';

/** Bütün tarihler: aralık verilince `searchArchive` eşleşen her işi satır olarak döner (yeniden eskiye). */
const ALL_DATES: DateRange = { from: '0000-01-01', to: '9999-12-31' };

/** İşler sekmesi: arama + durum çipleri + iş listesi (arşivliler hariç). */
export function JobsScreen() {
  const router = useRouter();
  const readOnly = useAccountReadOnly();
  const { compact, onScroll } = useScrollCompact();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<CustomerStatusFilter>('all');
  const { result } = useArchiveSearch('all', useDeferredValue(query), ALL_DATES);
  const rows = useMemo(() => result.orders.filter(({ order }) => matchesOrderStatus(order, status)), [result, status]);

  return (
    <View className="flex-1 bg-surface">
      <PhoneHeader title="İşler" />
      <View className="gap-3 px-4 pb-3">
        <SearchField query={query} onQueryChange={setQuery} placeholder="Ad, telefon veya iş numarası ara" />
        <View className="flex-row flex-wrap gap-2">
          {CUSTOMER_STATUS_FILTERS.map((option) => {
            const selected = option.value === status;
            return (
              <Pressable
                key={option.value}
                onPress={() => setStatus(option.value)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                className={`flex-grow items-center justify-center rounded-xl px-3 ${selected ? 'bg-primary' : 'border-[1.5px] border-line-strong bg-white'}`}
                style={{ minHeight: TOUCH.rowMin }}
              >
                <AppText className={`font-sans-bold text-[14.5px] ${selected ? 'text-white' : 'text-text'}`}>{option.label}</AppText>
              </Pressable>
            );
          })}
        </View>
      </View>
      <FlatList
        data={rows}
        onScroll={onScroll}
        scrollEventThrottle={32}
        keyExtractor={(row) => row.order.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 10, paddingHorizontal: 16, paddingBottom: FAB_CLEARANCE }}
        renderItem={({ item }) => (
          <JobRow
            order={item.order}
            customerName={item.customer?.name ?? '—'}
            onPress={() => router.push(`/orders/${item.order.id}/summary`)}
          />
        )}
        ListEmptyComponent={
          <AppText variant="subtitle" className="mt-8 text-center">
            {query.trim() === '' && status === 'all' ? 'Henüz iş yok. Yeni İş ile ilk işinizi açın.' : 'Bu aramaya uyan iş yok.'}
          </AppText>
        }
      />
      {!readOnly && <PhoneFab compact={compact} actions={[{ icon: 'newJob', label: 'Yeni İş', onPress: () => router.push('/jobs/new') }]} />}
    </View>
  );
}
