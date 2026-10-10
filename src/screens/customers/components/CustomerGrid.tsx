import { useState } from 'react';
import { type LayoutChangeEvent, ScrollView, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import type { Customer } from '../../../domain/customer';
import type { Order } from '../../../domain/order';
import { mostRecentOrderDate } from '../../../domain/order';
import { CustomerCard } from './CustomerCard';
import { computeCardWidth } from './customerGridLayout';

/**
 * Bir kartın altına inemeyeceği genişlik (contract'ta sayı yok, DEV kararı —
 * `CustomerCard`in eski `CARD_BASIS`inin taşınmış hâli, bkz. `customerGridLayout.ts`).
 */
const MIN_CARD_WIDTH = 320;
/**
 * İki kart arası boşluk (contract "aralık 12"). **`gap-3` className'iyle
 * senkron tutulmalı** — `computeCardWidth`in matematiği bu sayıyı JS
 * tarafında bilmek zorunda, Tailwind sınıfından okuyamaz.
 */
const CARD_GAP = 12;

interface CustomerGridProps {
  customers: Customer[];
  /** Filtre öncesi toplam müşteri sayısı — sıfır sonuç mesajını "hiç müşteri yok" (ayrı ekran) durumundan ayırmak için. */
  totalCustomerCount: number;
  /**
   * TÜM siparişler (`measurementStore.orders`, stabil selector referansı —
   * contract §7c-4: burada FİLTRELENMEZ, çağıran `state.orders`ı olduğu gibi
   * geçirir). Müşteri başına filtreleme render gövdesinde yapılır (1c-2d).
   */
  orders: Order[];
  /** Bir karta dokununca müşteri id'siyle çağrılır (Tur 1b, contract §3). */
  onPressCustomer: (id: string) => void;
}

/**
 * Kart ızgarası (contract §7a, §7a-4 "Tur 1a-d" madde 2). Sabit sütun sayısı
 * yazılmaz: satırın ÖLÇÜLEN genişliği `computeCardWidth`e verilir, sığıyorsa
 * iki sütun, sığmıyorsa tek sütun genişliği döner — kart sayısı 1 de olsa
 * (contract'ın "tek kart da bir sütun genişliğinde kalmalı" kuralı) 2 de
 * olsa AYNI genişlik kullanılır. `TemplateCard`in `flexGrow:1` tekniği
 * BİLEREK kullanılmadı — tek kartken satırın tamamına yayılma hatası
 * oradan geliyordu (bkz. `customerGridLayout.ts`in JSDoc'u).
 *
 * **Arama/filtre sonucu boşsa** (müşteri var ama hiçbiri eşleşmiyor) sessiz
 * bir boşluk yerine kısa bir ipucu gösterilir — bu, "Henüz müşteri
 * eklenmedi" boş durumundan (`EmptyCustomersState`, sıfır müşteri) AYRI bir
 * durum: contract'ta yazılı değil ama arama özelliğinin kendi sınır durumu
 * (disiplin: "sınır durumu eksikse tamamla" — boş sonuç ekranı görmezden
 * gelinmez, aksi hâlde arama "bozuk" görünür, contract §2/4'ün ruhuyla aynı).
 */
export function CustomerGrid({ customers, totalCustomerCount, orders, onPressCustomer }: CustomerGridProps) {
  const [rowWidth, setRowWidth] = useState(0);

  if (customers.length === 0 && totalCustomerCount > 0) {
    return (
      // U3: ızgaranın ilk kartının başlayacağı yer (px-6, üstten 24) — dikey
      // ortada klavye açıkken mesaj klavyenin arkasında kalıyordu.
      <View className="flex-1 items-center px-6 pt-6">
        <AppText variant="body" className="font-sans-medium text-[15px] text-text-muted">
          Eşleşen müşteri bulunamadı.
        </AppText>
      </View>
    );
  }

  function handleRowLayout(event: LayoutChangeEvent) {
    setRowWidth(event.nativeEvent.layout.width);
  }

  const cardWidth = computeCardWidth(rowWidth, MIN_CARD_WIDTH, CARD_GAP);

  return (
    <ScrollView className="flex-1" contentContainerClassName="px-6 pb-6 pt-1.5">
      <View className="flex-row flex-wrap gap-3" onLayout={handleRowLayout}>
        {customers.map((customer) => {
          const customerOrders = orders.filter((order) => order.customerId === customer.id);
          return (
            <CustomerCard
              key={customer.id}
              customer={customer}
              width={cardWidth}
              orderCount={customerOrders.length}
              lastOrderDate={mostRecentOrderDate(customerOrders)}
              onPress={() => onPressCustomer(customer.id)}
            />
          );
        })}
      </View>
    </ScrollView>
  );
}
