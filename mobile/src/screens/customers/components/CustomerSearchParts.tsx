import { Pressable, TextInput, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { TOUCH } from '../../../theme/layout';
import { CUSTOMER_STATUS_FILTERS, type CustomerStatusFilter } from '@shared/domain/customerStatus';

/** Arama kutusunun daralabileceği en küçük genişlik; yanındaki çipler sığmazsa alt satıra iner. */
export const SEARCH_FIELD_MIN_WIDTH = 340;

/** Arama kutusu: Müşteriler, Arşiv ve müşteri detayındaki iş araması. */
export function SearchField({ query, onQueryChange, placeholder }: { query: string; onQueryChange: (query: string) => void; placeholder: string }) {
  return (
    <View
      className="flex-row items-center gap-2.5 rounded-xl border-[1.5px] border-line-strong bg-white px-4"
      style={{ height: TOUCH.fieldHeight }}
    >
      <MaterialIcons name="search" size={21} className="text-text-label" />
      <TextInput allowFontScaling={false}
        value={query}
        onChangeText={onQueryChange}
        placeholder={placeholder}
        // `placeholderTextColor` `className`den okuyamıyor: `text.label` token'ının (#8B999B) kopyası.
        placeholderTextColor="#8B999B"
        className="flex-1 font-sans text-[16.5px] text-text"
      />
    </View>
  );
}

/** Durum çipleri: Tümü / Açık / Tamamlandı / İptal. */
export function StatusChips({ status, onStatusChange }: { status: CustomerStatusFilter; onStatusChange: (status: CustomerStatusFilter) => void }) {
  return (
    <View className="flex-row flex-wrap gap-3">
      {CUSTOMER_STATUS_FILTERS.map((option) => {
        const selected = option.value === status;
        return (
          <Pressable
            key={option.value}
            onPress={() => onStatusChange(option.value)}
            accessibilityLabel={`Durum: ${option.label}`}
            accessibilityState={{ selected }}
            className={
              selected
                ? 'items-center justify-center rounded-full border-[1.5px] border-primary bg-primary px-5'
                : 'items-center justify-center rounded-full border-[1.5px] border-line-strong bg-white px-5'
            }
            style={{ minHeight: TOUCH.rowMin }}
          >
            <AppText variant="body" className={selected ? 'font-sans-bold text-[15.5px] text-white' : 'font-sans-bold text-[15.5px] text-text-secondary'}>
              {option.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}
