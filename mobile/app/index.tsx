import { Redirect } from 'expo-router';

import { SHOWS_PHONE_LAYOUT } from '../src/lib/deviceLayout';

/**
 * Kök route artık müşteri listesine yönlendiriyor (Sipariş Akışı Tur 1b,
 * contract §3: "açılış ekranı müşteri listesi olur"). Ölçü Ekranı kendi
 * route'una taşındı (`app/orders/[id]/measurement.tsx`).
 *
 * `Redirect` `router.replace()` kullanır — index geçmişte YER TUTMAZ, bu
 * yüzden müşteri listesindeyken donanım geri tuşu doğrudan uygulamadan
 * çıkar (contract §3: "listede uygulamadan çıkar" — Tur 0'ın yarım
 * doğrulanan kriteri Tur 1b'de burada kapanıyor).
 */
export default function Index() {
  return <Redirect href={SHOWS_PHONE_LAYOUT ? '/today' : '/customers'} />;
}
