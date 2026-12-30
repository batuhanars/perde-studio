import { Stack } from 'expo-router';

import { SHOWS_PHONE_LAYOUT } from '../../src/lib/deviceLayout';
import { PhoneShell } from '../../src/screens/phone/PhoneShell';
import { AppShell } from '../../src/screens/shell/AppShell';
import { SCREEN_BACKGROUND } from '../../src/theme/screenBackground';

/**
 * Sol menülü ekranların ortak kabuğu (Fiyat contract §5a, F12): Müşteriler,
 * Kumaş Kataloğu, Arşiv, Ayarlar. `(shell)` bir route GRUBU, URL'e girmez:
 * `/customers`, `/customers/[id]`, `/catalog`, `/archive`, `/settings`. Ölçü ekranı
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
 *
 * İki tür geçiş var (`contracts/MENU_GECIS_CONTRACT.md`, sahibi kararı
 * 2026-10-19): rail'den bölüm değişimi (Müşteriler ↔ Kumaş Kataloğu ↔ Arşiv ↔ Ayarlar)
 * sekme gibi ANİMASYONSUZ; bölüm içinde derine inme (müşteri listesi ↔ detay)
 * kayar. native-stack'te `replace`/`push` gelen ekranın, `pop` çıkan ekranın
 * animasyonunu kullanır; dört kök ekran `none` olunca rail geçişi anında olur,
 * `customers/[id]` varsayılan kaymayı korur.
 */
export default function ShellLayout() {
  // Telefonda rail yerine alt sekme çubuğu; yollar aynı.
  const Shell = SHOWS_PHONE_LAYOUT ? PhoneShell : AppShell;
  return (
    <Shell>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: SCREEN_BACKGROUND } }}>
        <Stack.Screen name="today/index" options={{ animation: 'none' }} />
        <Stack.Screen name="customers/index" options={{ animation: 'none' }} />
        <Stack.Screen name="calendar/index" options={{ animation: 'none' }} />
        <Stack.Screen name="supply/index" options={{ animation: 'none' }} />
        <Stack.Screen name="catalog/index" options={{ animation: 'none' }} />
        <Stack.Screen name="suppliers/index" options={{ animation: 'none' }} />
        <Stack.Screen name="archive/index" options={{ animation: 'none' }} />
        <Stack.Screen name="report/index" options={{ animation: 'none' }} />
        <Stack.Screen name="settings/index" options={{ animation: 'none' }} />
      </Stack>
    </Shell>
  );
}
