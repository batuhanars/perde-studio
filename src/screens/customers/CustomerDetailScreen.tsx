import { useRouter } from 'expo-router';
import { useState } from 'react';
import { ScrollView, View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { useCustomerStore } from '../../store/customerStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { CustomerDetailTopBar } from './components/CustomerDetailTopBar';
import { CustomerInfoCard } from './components/CustomerInfoCard';
import { CustomerOrdersSection } from './components/CustomerOrdersSection';
import { NewCustomerBox } from './components/NewCustomerBox';

interface CustomerDetailScreenProps {
  customerId: string;
}

/**
 * Müşteri detay ekranı (Sipariş Akışı Tur 1b/1c, contract §7b, §7c). Sadece
 * compose eder — domain state `customerStore`da (müşteri) ve
 * `measurementStore`da (sipariş, contract §6b — ayrı bir `orderStore`
 * açılmadı), geçici UI durumu (düzenleme kutusu açık/kapalı) burada.
 *
 * **Rail artık burada DEĞİL** — `app/customers/_layout.tsx`'in
 * `CustomersShell`i besliyor (bkz. o dosyanın JSDoc'u), `CustomersScreen`le
 * aynı gerekçe.
 *
 * **"+ Yeni Sipariş" artık sipariş OLUŞTURMAZ** (Tur 2c, contract §10d/1 —
 * Tur 1c-2'nin "hiçbir şey sormaz, anında oluşturur" davranışını ezer): mod
 * seçimi ekranına (`/new-order/<id>`) yönlendirir, sipariş orada seçilen moda
 * göre oluşur. Aynı davranış hem üst şeritten hem sipariş bölümünün boş
 * durumundan tetiklenir — ikisi de `handleAddOrder`.
 *
 * **Var olan bir siparişe dokunmak** (`goToOrder`) MODA göre dallanır
 * (contract §10d/4): detaylı → `selectOrder` + ölçü ekranı (Tur 1c-2'nin
 * davranışı, aynen); hızlı → doğrudan `/quick-measurement/<id>` — hızlı
 * sipariş `selectedOrderId` hiç KURMAZ (contract §10i), o ekran kendi route
 * param'ından okur.
 *
 * **Müşteri bulunamazsa** (deep link'le rastgele bir id, ya da Faz 0'ın
 * RAM-only gerçeği: uygulama yeniden açılınca müşteri gider) sınır durumu —
 * sessizce boş bir ekran yerine kısa bir mesaj, geri düğmesi yine çalışır,
 * "+ Yeni Sipariş" çizilmez (bağlı olacağı müşteri yok).
 */
export function CustomerDetailScreen({ customerId }: CustomerDetailScreenProps) {
  const router = useRouter();
  const customer = useCustomerStore((state) => state.customers.find((item) => item.id === customerId) ?? null);
  // Selector'ın kendisi YENİ bir dizi ÜRETMEZ (`state.orders`, stabil
  // referans) — filtreleme render gövdesinde yapılıyor. Aksi hâlde
  // (`state.orders.filter(...)` doğrudan selector içinde) her çağrıda yeni
  // bir referans dönerdi; Zustand `useSyncExternalStore` üstüne kurulu
  // olduğu için `getSnapshot` her seferinde farklı bir referans görünce
  // React "Maximum update depth exceeded" ile sonsuz render döngüsüne
  // giriyor (cihazda görüldü, bu dosyanın ilk sürümünde) — kök neden bu.
  const orders = useMeasurementStore((state) => state.orders).filter((order) => order.customerId === customerId);
  const selectOrder = useMeasurementStore((state) => state.selectOrder);
  const [editOpen, setEditOpen] = useState(false);

  function goBack() {
    router.back();
  }

  function handleAddOrder() {
    // Tur 2c, contract §10d/1: sipariş burada OLUŞMAZ, mod seçimine gidilir.
    router.push(`/new-order/${customerId}`);
  }

  function goToOrder(orderId: string) {
    const order = orders.find((candidate) => candidate.id === orderId);
    if (order === undefined) return; // savunma: satırın kendi verisi listede olmalı
    if (order.mode === 'quick') {
      router.push(`/quick-measurement/${orderId}`);
      return;
    }
    selectOrder(orderId);
    router.push('/measurement');
  }

  if (customer === null) {
    return (
      <View className="flex-1">
        <CustomerDetailTopBar customerName="Müşteri bulunamadı" onBack={goBack} />
        <View className="flex-1 items-center justify-center">
          <AppText variant="body" className="font-sans-medium text-[15px] text-text-muted">
            Bu müşteri artık bulunamıyor.
          </AppText>
        </View>
      </View>
    );
  }

  return (
    <View className="flex-1">
      <CustomerDetailTopBar customerName={customer.name} onBack={goBack} onAddOrder={handleAddOrder} />

      <ScrollView className="flex-1">
        <CustomerInfoCard customer={customer} onEdit={() => setEditOpen(true)} />
        <CustomerOrdersSection orders={orders} onPressOrder={goToOrder} onAddOrder={handleAddOrder} />
      </ScrollView>

      <NewCustomerBox visible={editOpen} onClose={() => setEditOpen(false)} customer={customer} />
    </View>
  );
}
