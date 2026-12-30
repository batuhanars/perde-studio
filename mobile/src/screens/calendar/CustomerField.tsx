import { useDeferredValue, useMemo, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { activeCustomers, compareCustomersNewestFirst, matchesCustomerSearch } from '@shared/domain/customer';
import { AppText } from '../../components/ui/AppText';
import { useCustomerStore } from '../../store/customerStore';
import { TOUCH } from '../../theme/layout';
import { NewCustomerBox } from '../customers/components/NewCustomerBox';
import { SearchField } from '../customers/components/CustomerSearchParts';
import { PhoneButton } from '../phone/PhoneButton';
import { CALENDAR_TEXT } from '../phone/calendar/calendarTexts';

const MAX_RESULTS = 50;
const LIST_HEIGHT = TOUCH.fieldHeight * 4;

/** Tablet formunda müşteri: ara ve seç ya da yeni müşteri ekle. Arşivdekiler çıkmaz. */
export function CustomerField({
  value,
  onChange,
  allowNew = true,
}: {
  value: string | null;
  onChange: (customerId: string | null) => void;
  allowNew?: boolean;
}) {
  const customers = useCustomerStore((state) => state.customers);
  const selected = customers.find((customer) => customer.id === value);
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const [adding, setAdding] = useState(false);
  const results = useMemo(
    () =>
      activeCustomers(customers)
        .filter((customer) => matchesCustomerSearch(customer, deferred))
        .sort(compareCustomersNewestFirst)
        .slice(0, MAX_RESULTS),
    [customers, deferred]
  );

  return (
    <View className="gap-2">
      <AppText variant="label">{CALENDAR_TEXT.customer}</AppText>
      {selected !== undefined ? (
        <View className="gap-2 rounded-xl border border-line bg-white p-3">
          <AppText className="font-sans-bold text-[17px]">{selected.name}</AppText>
          <AppText variant="subtitle">{selected.phone ?? CALENDAR_TEXT.noPhone}</AppText>
          <AppText variant="subtitle">{selected.address ?? CALENDAR_TEXT.noAddress}</AppText>
          <PhoneButton label={CALENDAR_TEXT.changeCustomer} tone="outline" onPress={() => onChange(null)} />
        </View>
      ) : (
        <>
          <SearchField query={query} onQueryChange={setQuery} placeholder={CALENDAR_TEXT.customerPlaceholder} />
          <ScrollView
            nestedScrollEnabled
            keyboardShouldPersistTaps="handled"
            className="rounded-xl border border-line bg-white"
            style={{ maxHeight: LIST_HEIGHT }}
          >
            {results.map((customer) => (
              <Pressable
                key={customer.id}
                onPress={() => onChange(customer.id)}
                accessibilityRole="button"
                className="flex-row items-center justify-between gap-3 border-b border-line px-3"
                style={{ minHeight: TOUCH.rowMin }}
              >
                <AppText numberOfLines={1} className="flex-1 font-sans-bold text-[16px]">
                  {customer.name}
                </AppText>
                <AppText variant="subtitle">{customer.phone ?? ''}</AppText>
              </Pressable>
            ))}
            {results.length === 0 && (
              <AppText variant="subtitle" className="p-3">
                {CALENDAR_TEXT.customerEmpty}
              </AppText>
            )}
          </ScrollView>
          {allowNew && <PhoneButton label={CALENDAR_TEXT.newCustomer} tone="dashed" onPress={() => setAdding(true)} />}
        </>
      )}
      <NewCustomerBox visible={adding} onClose={() => setAdding(false)} onSaved={onChange} />
    </View>
  );
}
