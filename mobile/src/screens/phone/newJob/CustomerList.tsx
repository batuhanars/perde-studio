import { useDeferredValue, useMemo, useState, type ReactNode } from 'react';
import { FlatList, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { activeCustomers, compareCustomersNewestFirst, matchesCustomerSearch, matchesPhoneQuery, type Customer } from '@shared/domain/customer';
import { AppText } from '../../../components/ui/AppText';
import { useCustomerStore } from '../../../store/customerStore';
import { withBottomInset } from '../../../theme/layout';
import { SearchField } from '../../customers/components/CustomerSearchParts';
import { PhoneButton } from '../PhoneButton';
import { NewCustomerSheet, type NewCustomerInput } from './NewCustomerSheet';

interface CustomerListProps {
  onPick: (customer: Customer) => void;
  /** Yeni müşteri kaydı; `false` dönerse form açık kalır. Verilmezse Yeni Müşteri yoktur. */
  onCreate?: (input: NewCustomerInput) => boolean;
  createLabel?: string;
  /** Satırın sağındaki ek bilgi. */
  trailing?: (customer: Customer) => ReactNode;
}

/** Telefonun müşteri seçicisi: arama, Yeni Müşteri, liste (arşivdekiler hariç). */
export function CustomerList({ onPick, onCreate, createLabel, trailing }: CustomerListProps) {
  const { bottom } = useSafeAreaInsets();
  const customers = useCustomerStore((state) => state.customers);
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const [adding, setAdding] = useState(false);

  const rows = useMemo(
    () =>
      activeCustomers(customers)
        .filter((customer) => matchesCustomerSearch(customer, deferred))
        .sort(compareCustomersNewestFirst),
    [customers, deferred]
  );
  const text = query.trim();
  const looksLikePhone = matchesPhoneQuery(text, text);

  return (
    <View className="flex-1">
      <View className="gap-3 px-4 py-3">
        <SearchField query={query} onQueryChange={setQuery} placeholder="Müşteri adı veya telefon ara" />
        {onCreate !== undefined && <PhoneButton label="Yeni Müşteri" tone="outline" onPress={() => setAdding(true)} />}
      </View>
      <FlatList
        data={rows}
        keyExtractor={(customer) => customer.id}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 10, paddingHorizontal: 16, paddingBottom: withBottomInset(16, bottom) }}
        renderItem={({ item }) => (
          <Pressable
            onPress={() => onPick(item)}
            accessibilityRole="button"
            className="flex-row items-center gap-3 rounded-xl border border-line bg-white p-3.5"
          >
            <View className="flex-1">
              <AppText numberOfLines={1} className="font-sans-bold text-[17px]">
                {item.name}
              </AppText>
              <AppText className="font-sans-medium text-[14px] text-text-muted">{item.phone ?? '—'}</AppText>
            </View>
            {trailing?.(item)}
          </Pressable>
        )}
        ListEmptyComponent={
          <AppText variant="subtitle" className="mt-6 text-center">
            {text === ''
              ? 'Henüz müşteri yok. Yukarıdan ilk müşterinizi ekleyin.'
              : 'Bu aramaya uyan müşteri yok. Yeni Müşteri ile ekleyebilirsiniz.'}
          </AppText>
        }
      />
      {adding && onCreate !== undefined && createLabel !== undefined && (
        <NewCustomerSheet
          initialName={looksLikePhone ? '' : text}
          initialPhone={looksLikePhone ? text : ''}
          submitLabel={createLabel}
          onClose={() => setAdding(false)}
          onSubmit={(input) => {
            if (onCreate(input)) setAdding(false);
          }}
        />
      )}
    </View>
  );
}
