import { useRouter } from 'expo-router';
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from 'react';
import { View } from 'react-native';

import type { DateRange } from '@shared/domain/archiveSearch';
import type { CustomerFilter } from '@shared/domain/customer';
import { isUnfilteredCustomerList, type CustomerStatusFilter } from '@shared/domain/customerStatus';
import { activeCustomers, emptyCustomersMessage } from '@shared/domain/customer';
import { activeOrders } from '@shared/domain/order';
import { AddButton } from '../../components/shared/AddButton';
import { useAccountReadOnly } from '../../store/authStore';
import { useSyncMode } from '../../store/syncMode';
import { useSetupStore } from '../setup/setupStore';
import { useSetup } from '../setup/useSetup';
import { useSetupAutoOpen } from '../setup/useSetupAutoOpen';
import { TOUCH } from '../../theme/layout';
import { ScreenTopBar } from '../shell/ScreenTopBar';
import { BackupReminderBar } from './components/BackupReminderBar';
import { CustomerSearchBar } from './components/CustomerSearchBar';
import { EmptyCustomersState } from './components/EmptyCustomersState';
import { NewCustomerBox } from './components/NewCustomerBox';
import { SearchResultsList } from './components/SearchResultsList';
import { SetupStartCard } from './components/SetupStartCard';
import { ConflictBar } from '../sync/ConflictBar';
import { SyncReminderBar } from './components/SyncReminderBar';
import { useArchiveSearch } from './useArchiveSearch';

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
 * (`ScreenTopBar` koşulsuz), yalnız arama/filtre/ızgara alanı
 * `EmptyCustomersState`e dönüşüyor.
 *
 * **Navigasyon Tur 1b'de bağlandı** (contract §3: "Müşteri kartına dokunma
 * detayı açar; 'Yeni Müşteri' kaydedince doğrudan detaya gider"). İkisi de
 * aynı `goToCustomer`i kullanıyor — `NewCustomerBox`un `onSaved` prop'u
 * `CustomerGrid`in `onPressCustomer`iyle aynı imzayı (`(id: string) => void`)
 * paylaşıyor, ikinci bir yönlendirme fonksiyonu yazılmadı.
 *
 * **Arşivliler burada görünmez** (Teslim D-d): "Arşivdekiler" çipi kalktı,
 * arşiv `ArchiveScreen`de.
 */
export function CustomersScreen() {
  const router = useRouter();
  const syncMode = useSyncMode();
  const readOnly = useAccountReadOnly(); // salt okunur hesap: "Yeni Müşteri" yok (W5b)
  const [searchQuery, setSearchQuery] = useState('');
  // H1-d: kutu her tuşta hemen güncellenir, sonuç ertelenmiş sorguyla gecikmeli gelir.
  const deferredQuery = useDeferredValue(searchQuery);
  const [filter, setFilter] = useState<CustomerFilter>('all');
  const [status, setStatus] = useState<CustomerStatusFilter>('all');
  const [dateRange, setDateRange] = useState<DateRange | null>(null);
  const [newCustomerOpen, setNewCustomerOpen] = useState(false);
  const setup = useSetup();
  useSetupAutoOpen(setup.shouldOpen, '/customers');
  const newCustomerRequested = useSetupStore((state) => state.newCustomerRequested);

  // İlk kurulumun "Yeni Müşteri" düğmesi kutuyu açtırır.
  useEffect(() => {
    if (!newCustomerRequested) return;
    useSetupStore.getState().clearNewCustomerRequest();
    setNewCustomerOpen(true);
  }, [newCustomerRequested]);

  // Arama/süzme `searchArchive`te (saf, testli); kanca onu bir kez `useMemo` ile çağırır (Arşiv Arama A-g).
  const { customers: allCustomers, orders: allOrders, result } = useArchiveSearch(filter, deferredQuery, dateRange, status);

  const customers = activeCustomers(allCustomers);
  // K4: kayıt hiç yok ↔ hepsi arşivli iki ayrı metin.
  const emptyMessage = emptyCustomersMessage(allCustomers.length, customers.length);
  const statsOrders = useMemo(() => activeOrders(allOrders), [allOrders]);

  const noFilters = deferredQuery.trim() === '' && dateRange === null;
  // Boş sonuç metni (A2b): arama/tarih varsa tek metin; aktif müşteri yok metni yerinde.
  const resultEmptyMessage = emptyMessage !== null && noFilters ? emptyMessage : 'Bu aramayla eşleşen kayıt yok.';

  function openNewCustomer() {
    setNewCustomerOpen(true);
  }

  const grouped = isUnfilteredCustomerList({ query: deferredQuery, range: dateRange, filter, status });

  const goToCustomer = useCallback((id: string) => router.push(`/customers/${id}`), [router]);
  const goToOrder = useCallback((orderId: string) => router.push(`/orders/${orderId}/summary`), [router]);

  return (
    <View className="flex-1">
      <ScreenTopBar title="Müşteriler" />
      {syncMode ? <SyncReminderBar /> : <BackupReminderBar />}
      <ConflictBar inset />
      {setup.cardVisible && <SetupStartCard card={setup.card} onClose={setup.closeCard} onNewCustomer={openNewCustomer} />}

      {emptyMessage !== null ? (
        <EmptyCustomersState message={emptyMessage} onAddCustomer={openNewCustomer} />
      ) : (
        <>
          <CustomerSearchBar
            query={searchQuery}
            onQueryChange={setSearchQuery}
            filter={filter}
            onFilterChange={setFilter}
            status={status}
            onStatusChange={setStatus}
            dateRange={dateRange}
            onDateRangeChange={setDateRange}
            action={readOnly ? undefined : <AddButton label="Yeni Müşteri" onPress={openNewCustomer} height={TOUCH.fieldHeight} />}
          />
          <SearchResultsList
            result={result}
            grouped={grouped}
            statsOrders={statsOrders}
            emptyMessage={resultEmptyMessage}
            onPressCustomer={goToCustomer}
            onPressOrder={goToOrder}
          />
        </>
      )}

      <NewCustomerBox visible={newCustomerOpen} onClose={() => setNewCustomerOpen(false)} onSaved={goToCustomer} />
    </View>
  );
}
