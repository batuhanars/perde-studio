import { Redirect, useLocalSearchParams } from 'expo-router';

import { NewOrderScreen } from '../../src/screens/newOrder/NewOrderScreen';
import { useCustomerStore } from '../../src/store/customerStore';

/**
 * Mod seçimi route'u (Sipariş Akışı Tur 2c, contract §10d). Müşteri detayının
 * "+ Yeni Sipariş" düğmesinden geliniyor; sipariş burada henüz OLUŞMAZ
 * (contract §10d/1), yalnız hangi müşteri için mod seçileceği biliniyor.
 *
 * `app/customers/` **dışında** (contract §10d: "tasarımda rail yalnız liste
 * ve detayda") — `CustomersShell` bu ekranı giydirmez.
 *
 * **Geçersiz müşteri → `/customers`.** Boolean selector (`.some(...)`) her
 * çağrıda yeni bir PRİMİTİF döner, yeni bir dizi/obje değil — contract
 * §7c-4'ün "selector yeni referans üretmesin" dersi yalnız obje/dizi
 * referanslarını kapsıyor, `boolean` değer eşitliğiyle karşılaştırıldığı
 * için burada sonsuz render riski yok.
 */
export default function NewOrder() {
  const { customerId } = useLocalSearchParams<{ customerId: string }>();
  const customerExists = useCustomerStore((state) => state.customers.some((customer) => customer.id === customerId));

  if (!customerExists) {
    return <Redirect href="/customers" />;
  }

  return <NewOrderScreen customerId={customerId} />;
}
