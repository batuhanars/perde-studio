import { useRouter } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { FlatList, Pressable, ScrollView, View } from 'react-native';

import type { DateRange, OrderResult } from '@shared/domain/archiveSearch';
import { CUSTOMER_STATUS_FILTERS, groupJobs, matchesOrderStatus, type CustomerGroupKey, type CustomerStatusFilter } from '@shared/domain/customerStatus';
import { AppText } from '../../../components/ui/AppText';
import { useAccountReadOnly } from '../../../store/authStore';
import { useCustomerGroupStore } from '../../../store/customerGroupStore';
import { TOUCH } from '../../../theme/layout';
import { CustomerGroupHeader } from '../../customers/components/CustomerGroupHeader';
import { SearchField } from '../../customers/components/CustomerSearchParts';
import { useArchiveSearch } from '../../customers/useArchiveSearch';
import { PhoneButton } from '../PhoneButton';
import { PhoneHeader } from '../PhoneHeader';
import { JobRow } from './JobRow';

/** Bütün tarihler: aralık verilince `searchArchive` eşleşen her işi satır olarak döner (yeniden eskiye). */
const ALL_DATES: DateRange = { from: '0000-01-01', to: '9999-12-31' };

type ListItem = { kind: 'group'; key: CustomerGroupKey; text: string; open: boolean } | { kind: 'job'; job: OrderResult };

const itemKey = (item: ListItem) => (item.kind === 'group' ? `group:${item.key}` : item.job.order.id);

/**
 * İşler sekmesi: arama + durum çipleri + iş listesi (arşivliler hariç). Arama boş ve çip "Tümü" iken
 * tabletteki müşteri grupları (Devam eden · Tamamlandı · İptal); aksi halde düz liste.
 */
export function JobsScreen() {
  const router = useRouter();
  const readOnly = useAccountReadOnly();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<CustomerStatusFilter>('all');
  const deferredQuery = useDeferredValue(query);
  const { result } = useArchiveSearch('all', deferredQuery, ALL_DATES);
  const collapsed = useCustomerGroupStore((state) => state.collapsed);
  const toggleGroup = useCustomerGroupStore((state) => state.toggle);
  const grouped = deferredQuery.trim() === '' && status === 'all';
  const items = useMemo<ListItem[]>(() => {
    if (!grouped) {
      return result.orders.filter(({ order }) => matchesOrderStatus(order, status)).map((job) => ({ kind: 'job', job }));
    }
    return groupJobs(result.orders).flatMap(({ key, label, jobs }): ListItem[] => {
      const open = !collapsed.includes(key);
      const header: ListItem = { kind: 'group', key, text: `${label} · ${jobs.length}`, open };
      return open ? [header, ...jobs.map((job): ListItem => ({ kind: 'job', job }))] : [header];
    });
  }, [result, status, grouped, collapsed]);

  return (
    <View className="flex-1 bg-surface">
      <PhoneHeader title="İşler" />
      <View className="gap-3 px-4 pb-3">
        <SearchField query={query} onQueryChange={setQuery} placeholder="Ad, telefon veya iş numarası ara" />
        <ScrollView
          horizontal
          keyboardShouldPersistTaps="handled"
          showsHorizontalScrollIndicator={false}
          className="-mx-4 flex-grow-0"
          contentContainerStyle={{ flexGrow: 1, gap: 8, paddingHorizontal: 16 }}
        >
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
        </ScrollView>
      </View>
      <FlatList
        data={items}
        keyExtractor={itemKey}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 10, paddingHorizontal: 16, paddingBottom: 16 }}
        renderItem={({ item }) =>
          item.kind === 'group' ? (
            <CustomerGroupHeader text={item.text} open={item.open} onPress={() => toggleGroup(item.key)} />
          ) : (
            <JobRow
              order={item.job.order}
              customerName={item.job.customer?.name ?? '—'}
              onPress={() => router.push(`/orders/${item.job.order.id}/summary`)}
            />
          )
        }
        ListHeaderComponent={readOnly ? null : <PhoneButton label="+ Yeni İş" tone="dashed" onPress={() => router.push('/jobs/new')} />}
        ListEmptyComponent={
          <AppText variant="subtitle" className="mt-8 text-center">
            {query.trim() === '' && status === 'all' ? 'Henüz iş yok. Yeni İş ile ilk işinizi açın.' : 'Bu aramaya uyan iş yok.'}
          </AppText>
        }
      />
    </View>
  );
}
