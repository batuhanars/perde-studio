import { Redirect, useLocalSearchParams } from 'expo-router';
import { View } from 'react-native';

import { useMeasurementStore } from '../../src/store/measurementStore';

/**
 * Hızlı Ölçü route'u (Sipariş Akışı Tur 2c → 2d, contract §10d). **Bu dosya
 * Tur 2c'nin en küçük koruma ekranı** — mod seçimi kartının hızlı sipariş
 * oluşturup buraya `router.replace` etmesi için route'un VAR OLMASI (ve
 * doğru korumayı uygulaması) gerekiyor, ama ekranın kendisi (`QuickMeasurementScreen`)
 * henüz Tur 2d'nin işi. Görev sınırı: burada yalnız §10d'nin koruma kuralı
 * ("sipariş yok ya da hızlı değil → `/customers`") gerçek; geçerli durumda
 * boş bir zemin döner. Tur 2d bu boş zemini gerçek ekranla DEĞİŞTİRİR, route
 * dosyasının kendisi ve koruma mantığı aynı kalır.
 *
 * `state.orders` STABİL okunur, `.find()` render gövdesinde yapılır (contract
 * §7c-4'ün sonsuz render dersi — `/measurement`in kendi route dosyasıyla
 * aynı kalıp).
 */
export default function QuickMeasurement() {
  const { orderId } = useLocalSearchParams<{ orderId: string }>();
  const orders = useMeasurementStore((state) => state.orders);
  const order = orders.find((candidate) => candidate.id === orderId);

  if (order === undefined || order.mode !== 'quick') {
    return <Redirect href="/customers" />;
  }

  // Tur 2d: `QuickMeasurementScreen` buraya gelecek.
  return <View className="flex-1 bg-page" />;
}
