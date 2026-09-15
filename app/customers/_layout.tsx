import { Stack } from 'expo-router';

import { CustomersShell } from '../../src/screens/customers/CustomersShell';

/**
 * Müşteri ekranları (liste + detay) için ortak kabuk (Sipariş Akışı Tur 1b,
 * contract §7a: "Rail yalnız müşteri listesi ve müşteri detayında görünür").
 *
 * Vault'un Routing & View Mimarisi kuralı (ZORUNLU,
 * `stack/frontend/component-organization.md`): "Kalıcı çerçeve = layout/
 * navigator... değişen alan screen'dir." `CustomersShell` rail'i BİR KEZ
 * giydiriyor; `app/customers/index.tsx` (liste) ve `app/customers/[id].tsx`
 * (detay) arasındaki geçişte rail unmount OLMUYOR.
 *
 * `headerShown: false`: kök `_layout.tsx`deki aynı gerekçe — her ekranın
 * kendi üst şeridi var (`CustomersTopBar` / `CustomerDetailTopBar`),
 * router'ın kendi varsayılan başlığı eklenmez. Root `Stack`in
 * `screenOptions`ı bu İÇ İÇE `Stack`e miras kalmıyor (her navigator kendi
 * `screenOptions`ını taşır), bu yüzden burada AYRICA tanımlı.
 */
export default function CustomersLayout() {
  return (
    <CustomersShell>
      <Stack screenOptions={{ headerShown: false }} />
    </CustomersShell>
  );
}
