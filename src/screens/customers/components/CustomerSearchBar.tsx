import { Pressable, TextInput, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import type { CustomerFilter } from '../../../domain/customer';
import { TOUCH } from '../../../theme/layout';

interface FilterOption {
  value: CustomerFilter;
  label: string;
}

/** Tur 1a'da yalnız bu ikisi (contract §7a) — "Eksik ölçü" çipi çizilmez. */
const FILTER_OPTIONS: FilterOption[] = [
  { value: 'all', label: 'Tümü' },
  { value: 'thisMonth', label: 'Bu ay' },
];

interface CustomerSearchBarProps {
  query: string;
  onQueryChange: (query: string) => void;
  filter: CustomerFilter;
  onFilterChange: (filter: CustomerFilter) => void;
}

/**
 * Arama kutusu + filtre çipleri (contract §7a). Arama ad + telefonda
 * çalışır, Türkçe karakter duyarsız — eşleştirme mantığı burada değil
 * `domain/customer.ts`'teki `matchesCustomerSearch`te (saf fonksiyon,
 * testli); bu component yalnız girdiyi toplar.
 */
export function CustomerSearchBar({ query, onQueryChange, filter, onFilterChange }: CustomerSearchBarProps) {
  return (
    <View className="gap-3 px-6 pb-3 pt-5">
      <View
        className="flex-row items-center gap-2.5 rounded-xl border-[1.5px] border-line-strong bg-white px-4"
        style={{ height: TOUCH.fieldHeight }}
      >
        <MaterialIcons name="search" size={21} className="text-text-label" />
        <TextInput
          value={query}
          onChangeText={onQueryChange}
          placeholder="İsim veya telefon ara"
          // `placeholderTextColor` `className`den okuyamıyor (RN çekirdek
          // prop, NativeWind'in yamadığı bir yer) — `text.label` token'ının
          // (#8B999B) birebir kopyası, `chipColors.ts`teki aynı gerekçe.
          placeholderTextColor="#8B999B"
          className="flex-1 font-sans text-[16.5px] text-text"
        />
      </View>

      <View className="flex-row gap-3">
        {FILTER_OPTIONS.map((option) => {
          const selected = option.value === filter;
          return (
            <Pressable
              key={option.value}
              onPress={() => onFilterChange(option.value)}
              accessibilityLabel={option.label}
              className={
                selected
                  ? 'items-center justify-center rounded-xl bg-primary px-5'
                  : 'items-center justify-center rounded-xl border-[1.5px] border-line-strong bg-white px-5'
              }
              style={{ height: TOUCH.fieldHeight }}
            >
              <AppText
                variant="body"
                className={selected ? 'font-sans-bold text-base text-white' : 'font-sans-bold text-base text-text'}
              >
                {option.label}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
