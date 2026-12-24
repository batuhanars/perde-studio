import { Pressable, TextInput, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import type { DateRange } from '@shared/domain/archiveSearch';
import type { CustomerFilter } from '@shared/domain/customer';
import { CUSTOMER_STATUS_FILTERS, type CustomerStatusFilter } from '@shared/domain/customerStatus';
import { TOUCH } from '../../../theme/layout';
import { DateRangeChip } from './DateRangeChip';

interface FilterOption {
  value: CustomerFilter;
  label: string;
}

/** Tek seçimli grup: Tümü / Bu ay ("Arşivdekiler" Teslim D-d'de kalktı, arşiv ayrı ekran). "Eksik ölçü" çipi çizilmez. */
const FILTER_OPTIONS: FilterOption[] = [
  { value: 'all', label: 'Tümü' },
  { value: 'thisMonth', label: 'Bu ay' },
];

/** Arama kutusunun daralabileceği en küçük genişlik; çipler yanına sığmazsa alt satıra iner. */
const SEARCH_FIELD_MIN_WIDTH = 340;

interface CustomerSearchBarProps {
  query: string;
  onQueryChange: (query: string) => void;
  /** Verilmezse Tümü / Bu ay çipleri çizilmez (Arşiv ekranı, Teslim D-c). */
  filter?: CustomerFilter;
  onFilterChange?: (filter: CustomerFilter) => void;
  /** Durum çipleri (Teslim Revize BE): Tümü / Açık / Tamamlandı / İptal. Verilmezse çizilmez (Arşiv ekranı). */
  status?: CustomerStatusFilter;
  onStatusChange?: (status: CustomerStatusFilter) => void;
  /** "Tarih" çipi (Arşiv Arama A-d): ayrı, seçili görünümü etkilemez. */
  dateRange: DateRange | null;
  onDateRangeChange: (range: DateRange | null) => void;
}

/**
 * Arama kutusu, sağında Tümü / Bu ay / Tarih, altında durum çipleri (contract §7a). Arama ad + telefonda
 * çalışır, Türkçe karakter duyarsız — eşleştirme mantığı burada değil
 * `domain/customer.ts`'teki `matchesCustomerSearch`te (saf fonksiyon,
 * testli); bu component yalnız girdiyi toplar.
 */
export function CustomerSearchBar({
  query,
  onQueryChange,
  filter,
  onFilterChange,
  status,
  onStatusChange,
  dateRange,
  onDateRangeChange,
}: CustomerSearchBarProps) {
  return (
    <View className="gap-3 px-6 pb-3 pt-5">
      <View className="flex-row flex-wrap gap-3">
        <View
          className="flex-row items-center gap-2.5 rounded-xl border-[1.5px] border-line-strong bg-white px-4"
          style={{ height: TOUCH.fieldHeight, flexGrow: 1, flexShrink: 1, flexBasis: SEARCH_FIELD_MIN_WIDTH }}
        >
          <MaterialIcons name="search" size={21} className="text-text-label" />
          <TextInput allowFontScaling={false}
            value={query}
            onChangeText={onQueryChange}
            placeholder="Ad, telefon, iş no, oda veya kumaş ara"
            // `placeholderTextColor` `className`den okuyamıyor (RN çekirdek
            // prop, NativeWind'in yamadığı bir yer) — `text.label` token'ının
            // (#8B999B) birebir kopyası, `chipColors.ts`teki aynı gerekçe.
            placeholderTextColor="#8B999B"
            className="flex-1 font-sans text-[16.5px] text-text"
          />
        </View>

        <View className="flex-row gap-3">
          {filter !== undefined && onFilterChange !== undefined && FILTER_OPTIONS.map((option) => {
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
          <DateRangeChip range={dateRange} onChange={onDateRangeChange} />
        </View>
      </View>

      {status !== undefined && onStatusChange !== undefined && (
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
      )}
    </View>
  );
}
