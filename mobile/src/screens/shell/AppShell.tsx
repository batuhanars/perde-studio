import type { ReactNode } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { clampWidth, LAYOUT, SCREEN_BOTTOM_GAP, withBottomInset } from '../../theme/layout';
import { AppRail } from './AppRail';
import { SubscriptionStrip } from './SubscriptionStrip';

interface AppShellProps {
  children: ReactNode;
}

/**
 * Sol menülü ekranların ortak kabuğu — rail + değişen içerik (Sipariş Akışı
 * Tur 1b, contract §7a; Fiyat Tur P2'de `CustomersShell`den `AppShell`e
 * dönüştü, contract §5a: Müşteriler · Kumaş Kataloğu · Ayarlar aynı kabukta).
 *
 * Vault'un Routing & View Mimarisi kuralı (ZORUNLU,
 * `stack/frontend/component-organization.md`): "Kalıcı çerçeve = layout/
 * navigator... değişen alan screen'dir." Rail iki ekran arasında (liste ↔
 * detay) birebir aynı ve DEĞİŞMİYOR — bu yüzden `CustomersScreen` ve
 * `CustomerDetailScreen`in İKİSİNDE ayrı ayrı render edilmek yerine
 * `app/(shell)/_layout.tsx` bu component'i BİR KEZ giydiriyor; ekranlar
 * arası geçişte rail unmount OLMUYOR (Tur 1a'da `CustomersScreen`in kendi
 * içinde render ettiği rail + `railWidth` hesaplaması buraya taşındı, ikinci
 * bir kopyası `CustomerDetailScreen`e yazılmadı).
 *
 * Rail genişliği `onLayout` ile ÖLÇÜLMEZ: ilk karede ölçü 0 gelir, 0 alt sınıra
 * (180dp) sıkışır, ölçüm gelince oran değerine sıçrar ve rail bir kare kısa
 * görünür (RAIL_GENISLIK_CONTRACT R1). Kabuk tam ekran olduğu için pencere
 * genişliği kapsayıcı genişliğiyle aynıdır; `useWindowDimensions` değeri ilk
 * render'da hazırdır, mount sayısından bağımsızdır. (R2 ölçümü: Perde_Tablet
 * emülatöründe menü geçişlerinde kabuk yeniden mount OLMADI, yukarıdaki iddia
 * doğrulandı; düzeltme yine de ilk açılıştaki tek kareyi kapatır.)
 *
 * İçerik kapsayıcısı kendi sınırında kırpar (`overflow-hidden`): Android'de gelen
 * ekranın geçiş animasyonu büyütülmüş çizilip içerik alanının sol sınırını
 * aşıyor, rail'in üstünü örtüyor ve rail ≈0,5 sn kısalıp geri uzamış görünüyordu
 * (RAIL_GENISLIK_CONTRACT R3). Animasyonun kendisi değişmedi.
 *
 * Yönetici abonelik uyarı şeridi (`SubscriptionStrip`, Kimlik K2) içerik alanının
 * üstünde durur; yalnız bu kabuktaki (rail'li) ekranlarda görünür.
 */
export function AppShell({ children }: AppShellProps) {
  const { width: screenWidth } = useWindowDimensions();
  const railWidth = clampWidth(screenWidth, LAYOUT.customerRail);
  const { bottom: insetBottom } = useSafeAreaInsets();

  return (
    <View className="flex-1 flex-row bg-page">
      <View style={{ width: railWidth, overflow: 'hidden' }}>
        <AppRail />
      </View>

      <View className="flex-1 overflow-hidden bg-surface" style={{ paddingBottom: withBottomInset(SCREEN_BOTTOM_GAP, insetBottom) }}>
        <SubscriptionStrip />
        {children}
      </View>
    </View>
  );
}
