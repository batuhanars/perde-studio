import { useState } from 'react';
import { type LayoutChangeEvent, View } from 'react-native';

import type { CustomerFilter } from '../../domain/customer';
import { filterCustomers } from '../../domain/customer';
import { useCustomerStore } from '../../store/customerStore';
import { clampWidth, LAYOUT } from '../../theme/layout';
import { CustomerGrid } from './components/CustomerGrid';
import { CustomerRail } from './components/CustomerRail';
import { CustomerSearchBar } from './components/CustomerSearchBar';
import { CustomersTopBar } from './components/CustomersTopBar';
import { EmptyCustomersState } from './components/EmptyCustomersState';
import { NewCustomerBox } from './components/NewCustomerBox';

/**
 * Müşteri listesi ekranı (Sipariş Akışı Tur 1a, contract §7a, §7a-3). Sadece
 * compose eder — domain state `customerStore`da, geçici UI durumu (arama
 * metni, filtre, kutu açık/kapalı) burada, `MeasurementScreen`in
 * `containerWidth`/`pickerOpen` deseniyle aynı gerekçeyle (Faz 0'da da
 * ekran dosyaları bu tür geçici durumu kendi içinde tutuyor).
 *
 * **Rail ve üst şerit her zaman render edilir** (contract §7a boş durum:
 * "rail ve üst şerit durur") — `MeasurementScreen`in G10h'sinden farkı bu:
 * orada oda yokken TÜM üç parçalı düzen (rail dahil) kayboluyordu, burada
 * yalnız arama/filtre/ızgara alanı `EmptyCustomersState`e dönüşüyor.
 *
 * **Yönlendirme kararı bu dosyanın işi değil** (contract §5 girişi, dev'e
 * verilen not): ölçü ekranıyla arasında henüz bir geçiş yok, bu ekran kendi
 * route'unda (`app/customers.tsx`) yaşıyor. Tur 1b bu iki ekranı birbirine
 * bağlayacak.
 */
export function CustomersScreen() {
  const [containerWidth, setContainerWidth] = useState(0);
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<CustomerFilter>('all');
  const [newCustomerOpen, setNewCustomerOpen] = useState(false);

  const customers = useCustomerStore((state) => state.customers);
  const isEmpty = customers.length === 0;

  const filteredCustomers = filterCustomers(customers, { query: searchQuery, filter });
  const railWidth = clampWidth(containerWidth, LAYOUT.customerRail);

  function handleLayout(event: LayoutChangeEvent) {
    setContainerWidth(event.nativeEvent.layout.width);
  }

  function openNewCustomer() {
    setNewCustomerOpen(true);
  }

  return (
    <View className="flex-1 flex-row bg-page" onLayout={handleLayout}>
      <View style={{ width: railWidth, overflow: 'hidden' }}>
        <CustomerRail />
      </View>

      <View className="flex-1 bg-surface">
        <CustomersTopBar onAddCustomer={openNewCustomer} />

        {isEmpty ? (
          <EmptyCustomersState onAddCustomer={openNewCustomer} />
        ) : (
          <>
            <CustomerSearchBar query={searchQuery} onQueryChange={setSearchQuery} filter={filter} onFilterChange={setFilter} />
            <CustomerGrid customers={filteredCustomers} totalCustomerCount={customers.length} />
          </>
        )}
      </View>

      <NewCustomerBox visible={newCustomerOpen} onClose={() => setNewCustomerOpen(false)} />
    </View>
  );
}
