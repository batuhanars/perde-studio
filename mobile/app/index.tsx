import { Redirect } from 'expo-router';

import { SHOWS_PHONE_PROTOTYPE } from '../src/lib/deviceLayout';
import { PhonePrototype } from '../src/screens/measurement/phone/PhonePrototype';

/**
 * Kök route artık müşteri listesine yönlendiriyor (Sipariş Akışı Tur 1b,
 * contract §3: "açılış ekranı müşteri listesi olur"). Ölçü Ekranı kendi
 * route'una taşındı (`app/orders/[id]/measurement.tsx`).
 *
 * `Redirect` `router.replace()` kullanır — index geçmişte YER TUTMAZ, bu
 * yüzden müşteri listesindeyken donanım geri tuşu doğrudan uygulamadan
 * çıkar (contract §3: "listede uygulamadan çıkar" — Tur 0'ın yarım
 * doğrulanan kriteri Tur 1b'de burada kapanıyor).
 *
 * Telefon T0 denemesi: anahtar açık ve cihaz telefonsa örnek sipariş açılır. Ayrı bir route yok,
 * anahtar kapalıyken deneme ekranına ulaşan yol kalmaz.
 */
export default function Index() {
  if (SHOWS_PHONE_PROTOTYPE) return <PhonePrototype />;
  return <Redirect href="/customers" />;
}
