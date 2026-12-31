import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { AppAlert } from '../../store/alertStore';
import { MESSAGES, ORDER_MESSAGES } from '../../lib/messages';
import { withCustomerMessage, withOrderMessage } from '../../store/actionMessages';
import { AppText } from '../../components/ui/AppText';
import { activeOrders } from '@shared/domain/order';
import { archiveCustomerMessage, archiveOrderMessage } from '@shared/domain/recordActions';
import { archiveCustomer } from '../../store/archiveCustomer';
import { useCustomerStore } from '../../store/customerStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { requestDeleteCustomer, requestDeleteOrder } from '../archive/deleteFlow';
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
 * **Rail artık burada DEĞİL** — `app/(shell)/_layout.tsx`'in
 * `AppShell`i besliyor (bkz. o dosyanın JSDoc'u), `CustomersScreen`le
 * aynı gerekçe.
 *
 * **"+ Yeni Sipariş" siparişi anında oluşturur ve ölçü ekranını açar**
 * (Ölçü Modeli v2 Tur A, contract §3a — mod seçimi ekranı kalktı): `createOrder`
 * siparişi oluşturur, ardından `router.push(`/orders/${id}/measurement`)`. Aynı davranış
 * hem üst şeritten hem sipariş bölümünün boş durumundan tetiklenir — ikisi de
 * `handleAddOrder`.
 *
 * **Çift dokunma tek sipariş oluşturur** (Sipariş Akışı §10e'nin kuralı,
 * eskiden mod seçimi ekranındaydı). Senkron bir `useRef` bayrağı — ilk
 * dokunuş `true`ya çeker, sonraki dokunuşlar yok sayılır. `debounce` gibi
 * zaman tabanlı bir çözüm yerine bu tercih edildi çünkü gerçek risk zamanlama
 * değil "ölçü ekranı açılmadan önce ikinci bir oluşturma çağrısı" — bayrak
 * bunu kesin engelliyor. Eski ekran `router.replace` ile kapandığı için
 * bayrağı sıfırlamaya gerek yoktu; bu ekran `push` ile arkada AYAKTA kalır,
 * geri dönünce bir sonraki "Yeni Sipariş" çalışsın diye ekran odağa her
 * dönüşünde bayrak sıfırlanır (`useFocusEffect`).
 *
 * **Var olan bir siparişe dokunmak** (`goToOrder`) her zaman ölçü ekranı
 * route'una id ile gitmektir; seçimi route kendisi kurar (Kalıcılık §6b).
 *
 * **Müşteri bulunamazsa** (deep link'le rastgele bir id, ya da Faz 0'ın
 * RAM-only gerçeği: uygulama yeniden açılınca müşteri gider) sınır durumu —
 * sessizce boş bir ekran yerine kısa bir mesaj, geri düğmesi yine çalışır,
 * "+ Yeni Sipariş" çizilmez (bağlı olacağı müşteri yok).
 */
export function CustomerDetailScreen({ customerId }: CustomerDetailScreenProps) {
  const router = useRouter();
  const foundCustomer = useCustomerStore((state) => state.customers.find((item) => item.id === customerId) ?? null);
  // Arşivli müşteri "yok" gibi davranır (Kalıcılık contract §5): derin
  // bağlantı ya da arşivleme sonrası kısa bir kare için aynı mesaj.
  const customer = foundCustomer !== null && foundCustomer.archivedAt === null ? foundCustomer : null;
  // Selector'ın kendisi YENİ bir dizi ÜRETMEZ (`state.orders`, stabil
  // referans) — filtreleme render gövdesinde yapılıyor. Aksi hâlde
  // (`state.orders.filter(...)` doğrudan selector içinde) her çağrıda yeni
  // bir referans dönerdi; Zustand `useSyncExternalStore` üstüne kurulu
  // olduğu için `getSnapshot` her seferinde farklı bir referans görünce
  // React "Maximum update depth exceeded" ile sonsuz render döngüsüne
  // giriyor (cihazda görüldü, bu dosyanın ilk sürümünde) — kök neden bu.
  const orders = activeOrders(
    useMeasurementStore((state) => state.orders).filter((order) => order.customerId === customerId)
  );
  const createOrder = useMeasurementStore((state) => state.createOrder);
  const archiveOrders = useMeasurementStore((state) => state.archiveOrders);
  const [editOpen, setEditOpen] = useState(false);
  const hasCreatedOrderRef = useRef(false);

  useFocusEffect(
    useCallback(() => {
      hasCreatedOrderRef.current = false;
    }, [])
  );

  function goBack() {
    router.back();
  }

  function handleAddOrder() {
    if (hasCreatedOrderRef.current) return; // çift dokunma: ikinci çağrı yok sayılır
    hasCreatedOrderRef.current = true;

    const orderId = createOrder(customerId);
    router.push(`/orders/${orderId}/measurement`);
  }

  /** Var olan iş: önce özet (2026-12-28, sahibi); yeni iş doğrudan ölçü. */
  function goToOrder(orderId: string) {
    router.push(`/orders/${orderId}/summary`);
  }

  function handleArchiveCustomer() {
    if (customer === null) return;
    // İki adımlı onay (Kalıcılık contract §6c); "Geri alınamaz" YAZILMAZ —
    // arşivleme geri alınabilir (§13/4).
    AppAlert.alert('Müşteri arşivlensin mi?', archiveCustomerMessage(customer.name, orders.length), [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Arşivle',
        onPress: () => {
          withCustomerMessage(MESSAGES.customerArchived, () => archiveCustomer(customer.id));
          router.back();
        },
      },
    ]);
  }

  function handleArchiveOrder(orderId: string) {
    const order = orders.find((candidate) => candidate.id === orderId);
    if (order === undefined) return;
    AppAlert.alert('İş arşivlensin mi?', archiveOrderMessage(order.number), [
      { text: 'Vazgeç', style: 'cancel' },
      { text: 'Arşivle', onPress: () => withOrderMessage(order.id, ORDER_MESSAGES.orderArchived, () => archiveOrders([order.id], new Date().toISOString())) },
    ]);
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
      <CustomerDetailTopBar customerName={customer.name} onBack={goBack} />

      {/* "handled": iş araması açıkken (klavye) çip ve satır ilk dokunuşta çalışır. */}
      <ScrollView className="flex-1" keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
        <CustomerInfoCard
          customer={customer}
          onEdit={() => setEditOpen(true)}
          onArchive={handleArchiveCustomer}
          onDelete={() => requestDeleteCustomer(customer.id, goBack)}
        />
        <CustomerOrdersSection
          key={customer.id}
          orders={orders}
          onPressOrder={goToOrder}
          onAddOrder={handleAddOrder}
          onArchiveOrder={handleArchiveOrder}
          onDeleteOrder={(orderId) => requestDeleteOrder(orderId)}
        />
      </ScrollView>

      <NewCustomerBox visible={editOpen} onClose={() => setEditOpen(false)} customer={customer} />
    </View>
  );
}
