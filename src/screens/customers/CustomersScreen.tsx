import { useRouter } from 'expo-router';
import { useDeferredValue, useMemo, useState } from 'react';
import { ScrollView, View } from 'react-native';

import type { ArchiveView, DateRange } from '../../domain/archiveSearch';
import { buildFabricLabelMap, searchArchive } from '../../domain/archiveSearch';
import { activeCustomers, emptyCustomersMessage, isArchived } from '../../domain/customer';
import { activeOrders } from '../../domain/order';
import { useCatalogStore } from '../../store/catalogStore';
import { useCustomerStore } from '../../store/customerStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { unarchiveCustomer, unarchiveOrder } from '../../store/restoreFromArchive';
import { AppText } from '../../components/ui/AppText';
import { CustomerGrid } from './components/CustomerGrid';
import { CustomerSearchBar } from './components/CustomerSearchBar';
import { BackupReminderBar } from './components/BackupReminderBar';
import { CustomersTopBar } from './components/CustomersTopBar';
import { EmptyCustomersState } from './components/EmptyCustomersState';
import { NewCustomerBox } from './components/NewCustomerBox';
import { OrderResultsSection } from './components/OrderResultsSection';

/**
 * Müşteri listesi ekranı (Sipariş Akışı Tur 1a/1b, contract §7a, §7a-3, §3).
 * Sadece compose eder — domain state `customerStore`da, geçici UI durumu
 * (arama metni, filtre, kutu açık/kapalı) burada.
 *
 * **Rail artık burada DEĞİL** (Tur 1b) — `app/(shell)/_layout.tsx`'in
 * `AppShell`i tarafından besleniyor, bkz. o dosyanın JSDoc'u. Bu ekran
 * yalnız rail'in SAĞINDAKİ değişen içeriği render ediyor.
 *
 * **Boş durum** (contract §7a): rail ve üst şerit her zaman render edilir
 * (`CustomersTopBar` koşulsuz), yalnız arama/filtre/ızgara alanı
 * `EmptyCustomersState`e dönüşüyor.
 *
 * **Navigasyon Tur 1b'de bağlandı** (contract §3: "Müşteri kartına dokunma
 * detayı açar; 'Yeni Müşteri' kaydedince doğrudan detaya gider"). İkisi de
 * aynı `goToCustomer`i kullanıyor — `NewCustomerBox`un `onSaved` prop'u
 * `CustomerGrid`in `onPressCustomer`iyle aynı imzayı (`(id: string) => void`)
 * paylaşıyor, ikinci bir yönlendirme fonksiyonu yazılmadı.
 */
export function CustomersScreen() {
  const router = useRouter();
  const [searchQuery, setSearchQuery] = useState('');
  // H1-d: kutu her tuşta hemen güncellenir, sonuç ertelenmiş sorguyla gecikmeli gelir.
  const deferredQuery = useDeferredValue(searchQuery);
  const [filter, setFilter] = useState<ArchiveView>('all');
  const [dateRange, setDateRange] = useState<DateRange | null>(null);
  const [newCustomerOpen, setNewCustomerOpen] = useState(false);

  // Arşivliler store'da durur; arama/süzme `searchArchive`te (saf, testli),
  // burada yalnız bir kez `useMemo` ile çağrılır (Arşiv Arama A-g).
  const allCustomers = useCustomerStore((state) => state.customers);
  const allOrders = useMeasurementStore((state) => state.orders);
  const fabrics = useCatalogStore((state) => state.fabrics);
  const fabricLabels = useMemo(() => buildFabricLabelMap(fabrics), [fabrics]);

  const customers = activeCustomers(allCustomers);
  // K4: kayıt hiç yok ↔ hepsi arşivli iki ayrı metin.
  const emptyMessage = emptyCustomersMessage(allCustomers.length, customers.length);
  const hasArchived = allCustomers.some(isArchived) || allOrders.some(isArchived);
  // Arşivde hiçbir şey kalmadıysa "Arşivdekiler" seçili kalmaz.
  const effectiveFilter: ArchiveView = filter === 'archived' && !hasArchived ? 'all' : filter;
  const archiveView = effectiveFilter === 'archived';

  const result = useMemo(
    () =>
      searchArchive({
        customers: allCustomers,
        orders: allOrders,
        fabricLabels,
        query: deferredQuery,
        range: dateRange,
        view: effectiveFilter,
      }),
    [allCustomers, allOrders, fabricLabels, deferredQuery, dateRange, effectiveFilter]
  );
  // Kart sayacı: arşiv görünümünde müşterinin tüm siparişleri, aksi halde aktif olanlar.
  const cardOrders = useMemo(() => (archiveView ? allOrders : activeOrders(allOrders)), [archiveView, allOrders]);

  const noFilters = deferredQuery.trim() === '' && dateRange === null;
  // Boş sonuç metni (A2b): arama/tarih varsa tek metin; arşiv/aktif müşteri yok metinleri yerinde.
  const resultEmptyMessage =
    archiveView && noFilters
      ? 'Arşivde kayıt yok.'
      : emptyMessage !== null && noFilters
        ? emptyMessage
        : 'Bu aramayla eşleşen kayıt yok.';

  function openNewCustomer() {
    setNewCustomerOpen(true);
  }

  function goToCustomer(id: string) {
    router.push(`/customers/${id}`);
  }

  function goToOrder(orderId: string) {
    router.push(`/orders/${orderId}/measurement`);
  }

  return (
    <View className="flex-1">
      <CustomersTopBar onAddCustomer={openNewCustomer} />
      <BackupReminderBar />

      {emptyMessage !== null && !hasArchived ? (
        <EmptyCustomersState message={emptyMessage} onAddCustomer={openNewCustomer} />
      ) : (
        <>
          <CustomerSearchBar
            query={searchQuery}
            onQueryChange={setSearchQuery}
            filter={effectiveFilter}
            onFilterChange={setFilter}
            dateRange={dateRange}
            onDateRangeChange={setDateRange}
          />
          <ScrollView className="flex-1" contentContainerClassName="gap-6 px-6 pb-6 pt-1.5" keyboardShouldPersistTaps="handled">
            {result.showCustomers && (
              <CustomerGrid
                customers={result.customers}
                orders={cardOrders}
                onPressCustomer={goToCustomer}
                onRestoreCustomer={archiveView ? unarchiveCustomer : undefined}
              />
            )}
            {result.showOrders && !result.isEmpty && (
              <OrderResultsSection
                results={result.orders}
                onPressOrder={goToOrder}
                onRestoreOrder={archiveView ? unarchiveOrder : undefined}
              />
            )}
            {result.isEmpty && (
              <AppText variant="body" className="font-sans-medium text-[15px] text-text-muted">
                {resultEmptyMessage}
              </AppText>
            )}
          </ScrollView>
        </>
      )}

      <NewCustomerBox visible={newCustomerOpen} onClose={() => setNewCustomerOpen(false)} onSaved={goToCustomer} />
    </View>
  );
}
