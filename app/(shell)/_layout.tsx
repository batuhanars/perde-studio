import { Stack } from 'expo-router';

import { AppShell } from '../../src/screens/shell/AppShell';

/**
 * Sol menülü ekranların ortak kabuğu (Fiyat contract §5a, F12): Müşteriler,
 * Kumaş Kataloğu, Ayarlar. `(shell)` bir route GRUBU, URL'e girmez:
 * `/customers`, `/customers/[id]`, `/catalog`, `/settings`. Ölçü ekranı
 * (`/orders/[id]/measurement`) grubun dışında, rail'siz tam ekran.
 *
 * Vault'un Routing & View Mimarisi kuralı (ZORUNLU,
 * `stack/frontend/component-organization.md`): "Kalıcı çerçeve = layout/
 * navigator... değişen alan screen'dir." `AppShell` rail'i BİR KEZ giydiriyor;
 * menü öğeleri ve müşteri liste ↔ detay arasındaki geçişte rail unmount OLMUYOR.
 *
 * `headerShown: false`: kök `_layout.tsx`deki aynı gerekçe — her ekranın
 * kendi üst şeridi var; root `Stack`in `screenOptions`ı iç navigator'a miras
 * kalmadığı için burada AYRICA tanımlı.
 */
export default function ShellLayout() {
  return (
    <AppShell>
      <Stack screenOptions={{ headerShown: false }} />
    </AppShell>
  );
}
