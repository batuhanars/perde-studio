import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import type { DateRange } from '@shared/domain/archiveSearch';
import type { CustomerFilter } from '@shared/domain/customer';
import type { CustomerStatusFilter } from '@shared/domain/customerStatus';
import { TOUCH } from '../../../theme/layout';
import { SEARCH_FIELD_MIN_WIDTH, SearchField, StatusChips } from './CustomerSearchParts';
import { DateRangeChip } from './DateRangeChip';

interface FilterOption {
  value: CustomerFilter;
  label: string;
}

/** Tek seçimli grup: Tüm tarihler / Bu ay (yandaki durum "Tümü"süyle karışmasın) ("Arşivdekiler" Teslim D-d'de kalktı, arşiv ayrı ekran). "Eksik ölçü" çipi çizilmez. */
const FILTER_OPTIONS: FilterOption[] = [
  { value: 'all', label: 'Tüm tarihler' },
  { value: 'thisMonth', label: 'Bu ay' },
];

interface CustomerSearchBarProps {
  query: string;
  onQueryChange: (query: string) => void;
  /** Verilmezse Tüm tarihler / Bu ay çipleri çizilmez (Arşiv ekranı, Teslim D-c). */
  filter?: CustomerFilter;
  onFilterChange?: (filter: CustomerFilter) => void;
  /** Durum çipleri (Teslim Revize BE): Tümü / Açık / Tamamlandı / İptal. Verilmezse çizilmez (Arşiv ekranı). */
  status?: CustomerStatusFilter;
  onStatusChange?: (status: CustomerStatusFilter) => void;
  /** "Tarih" çipi (Arşiv Arama A-d): ayrı, seçili görünümü etkilemez. */
  dateRange: DateRange | null;
  onDateRangeChange: (range: DateRange | null) => void;
  /** Arama kutusunun sağındaki düğme (Yeni Müşteri). */
  action?: ReactNode;
}

/**
 * Müşteriler: üstte arama + `action`, altta solda tarih, sağda durum çipleri. Arşiv (durum yok): arama + Tarih tek
 * satır. Arama ad + telefonda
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
  action,
}: CustomerSearchBarProps) {
  const hasStatus = status !== undefined && onStatusChange !== undefined;
  const chipHeight = hasStatus ? TOUCH.rowMin : TOUCH.fieldHeight;

  const dateChips = (
    <View className="flex-row gap-3">
      {filter !== undefined && onFilterChange !== undefined && FILTER_OPTIONS.map((option) => {
        const selected = option.value === filter;
        return (
          <Pressable
            key={option.value}
            onPress={() => onFilterChange(option.value)}
            accessibilityLabel={option.label}
            accessibilityState={{ selected }}
            className={
              selected
                ? 'items-center justify-center rounded-xl bg-primary px-5'
                : 'items-center justify-center rounded-xl border-[1.5px] border-line-strong bg-white px-5'
            }
            style={{ height: chipHeight }}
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
      <DateRangeChip range={dateRange} onChange={onDateRangeChange} height={chipHeight} />
    </View>
  );

  return (
    <View className="gap-3 px-6 pb-3 pt-5">
      <View className="flex-row flex-wrap gap-3">
        <View style={{ flexGrow: 1, flexShrink: 1, flexBasis: SEARCH_FIELD_MIN_WIDTH }}>
          <SearchField query={query} onQueryChange={onQueryChange} placeholder="Ad, telefon, iş no, oda veya kumaş ara" />
        </View>
        {!hasStatus && dateChips}
        {action}
      </View>

      {hasStatus && (
        <View className="flex-row flex-wrap items-center justify-between gap-3">
          {dateChips}
          <StatusChips status={status} onStatusChange={onStatusChange} />
        </View>
      )}
    </View>
  );
}
