import { useRouter } from 'expo-router';
import { useRef, useState } from 'react';
import { type LayoutChangeEvent, View } from 'react-native';

import { nextOrderNumber, type OrderMode } from '../../domain/order';
import { useCustomerStore } from '../../store/customerStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { ModeCard } from './components/ModeCard';
import { computeModeCardWidth } from './components/modeCardLayout';
import { NewOrderTopBar } from './components/NewOrderTopBar';
import { AppText } from '../../components/ui/AppText';

interface NewOrderScreenProps {
  customerId: string;
}

/**
 * Mod seçimi ekranı (Sipariş Akışı Tur 2c, contract §10d, §10e). Sadece
 * compose eder — domain eylemi (`createOrder`) `measurementStore`da.
 *
 * **Bu ekran sipariş OLUŞTURMAZ, yalnız gösterir.** Sipariş yalnız bir karta
 * dokununca oluşur (contract §10d/2-3): "geri dönünce sipariş listede yeni
 * satır yok" kriteri tam olarak bunu doğruluyor.
 *
 * **Müşteri var olduğu doğrulanmış olarak varsayılır** — geçersiz `customerId`
 * durumu route dosyasının işi (`app/new-order/[customerId].tsx`, contract
 * §10d: "geçersizse Redirect → /customers"), bu ekran ayrıca bir "bulunamadı"
 * durumu çizmez.
 *
 * **Sipariş numarası önizlemesi** `nextOrderNumber(orders)` — TÜM siparişler
 * üzerinden (contract §10i'nin `createOrder`ı da aynı listeyi kullanıyor,
 * `state.orders`, müşteriye göre filtrelenmiyor), bu yüzden kart seçilip
 * gerçek sipariş oluşunca aynı numara çıkar.
 *
 * **Çift dokunma tek sipariş oluşturur** (contract §10e: "çift dokunma iki
 * sipariş oluşturmaz"). Dev kararı: senkron bir `useRef` bayrağı — ilk
 * dokunuş `true`ya çeker, sonraki dokunuşlar yok sayılır. `createOrder` +
 * `router.replace` senkron çalıştığı için (aradan bir `await` yok) bir
 * state'e (`useState`) gerek yok; ekran zaten `replace` ile hemen unmount
 * olacağı için bayrağı sıfırlamaya da gerek yok. `debounce` gibi zaman
 * tabanlı bir çözüm yerine bu tercih edildi çünkü gerçek risk zamanlama değil
 * "aynı ekranda ikinci bir oluşturma çağrısı" — bayrak bunu kesin engelliyor.
 */
export function NewOrderScreen({ customerId }: NewOrderScreenProps) {
  const router = useRouter();
  const customerName = useCustomerStore(
    (state) => state.customers.find((customer) => customer.id === customerId)?.name ?? ''
  );
  const orders = useMeasurementStore((state) => state.orders);
  const createOrder = useMeasurementStore((state) => state.createOrder);
  const [bodyWidth, setBodyWidth] = useState(0);

  const hasCreatedOrderRef = useRef(false);

  function handleBodyLayout(event: LayoutChangeEvent) {
    setBodyWidth(event.nativeEvent.layout.width);
  }

  function handleSelectMode(mode: OrderMode) {
    if (hasCreatedOrderRef.current) return; // çift dokunma: ikinci çağrı yok sayılır
    hasCreatedOrderRef.current = true;

    const orderId = createOrder(customerId, mode);
    router.replace(mode === 'detailed' ? '/measurement' : `/quick-measurement/${orderId}`);
  }

  const cardWidth = computeModeCardWidth(bodyWidth);

  return (
    <View className="flex-1 bg-canvas">
      <NewOrderTopBar
        onBack={() => router.back()}
        customerName={customerName}
        previewOrderNumber={nextOrderNumber(orders)}
      />

      <View className="flex-1 items-center justify-center gap-[26px] p-10" onLayout={handleBodyLayout}>
        <AppText
          variant="body"
          className="font-sans-bold text-[28px] text-text"
          style={{ letterSpacing: -0.28 }}
        >
          Ölçüyü nasıl alacaksın?
        </AppText>

        <View className="flex-row gap-6">
          <ModeCard mode="detailed" width={cardWidth} onPress={() => handleSelectMode('detailed')} />
          <ModeCard mode="quick" width={cardWidth} onPress={() => handleSelectMode('quick')} />
        </View>
      </View>
    </View>
  );
}
