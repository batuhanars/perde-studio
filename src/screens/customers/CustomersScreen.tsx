import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import type { CustomerFilter } from '../../domain/customer';
import { activeCustomers, emptyCustomersMessage, filterCustomers } from '../../domain/customer';
import { activeOrders } from '../../domain/order';
import { useCustomerStore } from '../../store/customerStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { CustomerGrid } from './components/CustomerGrid';
import { CustomerSearchBar } from './components/CustomerSearchBar';
import { BackupReminderBar } from './components/BackupReminderBar';
import { CustomersTopBar } from './components/CustomersTopBar';
import { EmptyCustomersState } from './components/EmptyCustomersState';
import { NewCustomerBox } from './components/NewCustomerBox';

/**
 * Müşteri listesi ekranı (Sipariş Akışı Tur 1a/1b, contract §7a, §7a-3, §3).
 * Sadece compose eder — domain state `customerStore`da, geçici UI durumu
 * (arama metni, filtre, kutu açık/kapalı) burada.
 *
 * **Rail artık burada DEĞİL** (Tur 1b) — `app/customers/_layout.tsx`'in
 * `CustomersShell`i tarafından besleniyor, bkz. o dosyanın JSDoc'u. Bu ekran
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
  const [filter, setFilter] = useState<CustomerFilter>('all');
  const [newCustomerOpen, setNewCustomerOpen] = useState(false);

  // Arşivliler store'da durur, ekran süzer (Kalıcılık contract §5). Süzme
  // selector içinde değil, render gövdesinde (§7c-4 dersi).
  const allCustomers = useCustomerStore((state) => state.customers);
  const customers = activeCustomers(allCustomers);
  // Stabil selector — `state.orders` doğrudan (contract §7c-4: filtreleme
  // burada değil, `CustomerGrid`in render gövdesinde müşteri başına yapılır).
  const orders = activeOrders(useMeasurementStore((state) => state.orders));
  // K4: kayıt hiç yok ↔ hepsi arşivli iki ayrı metin.
  const emptyMessage = emptyCustomersMessage(allCustomers.length, customers.length);

  const filteredCustomers = filterCustomers(customers, { query: searchQuery, filter });

  function openNewCustomer() {
    setNewCustomerOpen(true);
  }

  function goToCustomer(id: string) {
    router.push(`/customers/${id}`);
  }

  return (
    <View className="flex-1">
      <CustomersTopBar onAddCustomer={openNewCustomer} />
      <BackupReminderBar />

      {emptyMessage !== null ? (
        <EmptyCustomersState message={emptyMessage} onAddCustomer={openNewCustomer} />
      ) : (
        <>
          <CustomerSearchBar query={searchQuery} onQueryChange={setSearchQuery} filter={filter} onFilterChange={setFilter} />
          <CustomerGrid
            customers={filteredCustomers}
            totalCustomerCount={customers.length}
            orders={orders}
            onPressCustomer={goToCustomer}
          />
        </>
      )}

      <NewCustomerBox visible={newCustomerOpen} onClose={() => setNewCustomerOpen(false)} onSaved={goToCustomer} />
    </View>
  );
}
