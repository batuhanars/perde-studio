import { useDeferredValue, useState } from 'react';
import { View } from 'react-native';

import type { DateRange } from '@shared/domain/archiveSearch';
import { isUnfilteredCustomerList, type CustomerStatusFilter } from '@shared/domain/customerStatus';
import { MESSAGES, ORDER_MESSAGES } from '../../lib/messages';
import { withCustomerMessage, withOrderMessage } from '../../store/actionMessages';
import { unarchiveCustomer, unarchiveOrder } from '../../store/restoreFromArchive';
import { CustomerSearchBar } from '../customers/components/CustomerSearchBar';
import { SearchResultsList } from '../customers/components/SearchResultsList';
import { useArchiveSearch } from '../customers/useArchiveSearch';
import { ScreenTopBar } from '../shell/ScreenTopBar';
import { requestDeleteCustomer, requestDeleteOrder } from './deleteFlow';

/** Arşivdeki kayıtlar açılmaz (kart/satır dokunulmaz); liste sözleşmesi bir işlev ister. */
function ignore(): void {}

const ARCHIVE_ACTIONS = {
  customers: {
    onRestore: (id: string) => withCustomerMessage(MESSAGES.customerRestored, () => unarchiveCustomer(id)),
    onDelete: requestDeleteCustomer,
  },
  orders: {
    onRestore: (id: string) => withOrderMessage(id, ORDER_MESSAGES.orderRestored, () => unarchiveOrder(id)),
    onDelete: requestDeleteOrder,
  },
};

/**
 * Arşiv ekranı (Teslim D-c): arşivlenen müşteriler ve siparişler. Müşteriler
 * ekranının "Arşivdekiler" çipinin yerini aldı; metin araması ve tarih aralığı
 * çipi aynı (`searchArchive`, `view: 'archived'`), Tümü / Bu ay çipleri yok. Durum seçicisi ve
 * durum grupları Müşteriler ekranındakiyle aynı.
 * Sıra `archivedAt` azalan. Kayıtlar açılmaz; ⋮ menüsü "Arşivden Çıkar" ve "Kalıcı Olarak Sil" (D-f).
 */
export function ArchiveScreen() {
  const [searchQuery, setSearchQuery] = useState('');
  // H1-d: kutu her tuşta hemen güncellenir, sonuç ertelenmiş sorguyla gecikmeli gelir.
  const deferredQuery = useDeferredValue(searchQuery);
  const [dateRange, setDateRange] = useState<DateRange | null>(null);

  const [status, setStatus] = useState<CustomerStatusFilter>('all');

  const { orders, result } = useArchiveSearch('archived', deferredQuery, dateRange, status);

  const noFilters = isUnfilteredCustomerList({ query: deferredQuery, range: dateRange, filter: 'all', status });
  const emptyMessage = noFilters ? 'Arşivde kayıt yok.' : 'Bu aramayla eşleşen kayıt yok.';

  return (
    <View className="flex-1">
      <ScreenTopBar title="Arşiv" />
      <CustomerSearchBar
        query={searchQuery}
        onQueryChange={setSearchQuery}
        status={status}
        onStatusChange={setStatus}
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
      />
      <SearchResultsList
        result={result}
        grouped={noFilters}
        // Arşivde kart sayacı müşterinin tüm siparişlerini sayar (Arşiv Arama A-e).
        statsOrders={orders}
        emptyMessage={emptyMessage}
        onPressCustomer={ignore}
        onPressOrder={ignore}
        archive={ARCHIVE_ACTIONS}
      />
    </View>
  );
}
