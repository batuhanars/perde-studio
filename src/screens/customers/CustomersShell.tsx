import type { ReactNode } from 'react';
import { useState } from 'react';
import { type LayoutChangeEvent, View } from 'react-native';

import { clampWidth, LAYOUT } from '../../theme/layout';
import { CustomerRail } from './components/CustomerRail';

interface CustomersShellProps {
  children: ReactNode;
}

/**
 * Müşteri ekranlarının ortak kabuğu — rail + değişen içerik (Sipariş Akışı
 * Tur 1b, contract §7a: "Rail yalnız müşteri listesi ve müşteri detayında
 * görünür").
 *
 * Vault'un Routing & View Mimarisi kuralı (ZORUNLU,
 * `stack/frontend/component-organization.md`): "Kalıcı çerçeve = layout/
 * navigator... değişen alan screen'dir." Rail iki ekran arasında (liste ↔
 * detay) birebir aynı ve DEĞİŞMİYOR — bu yüzden `CustomersScreen` ve
 * `CustomerDetailScreen`in İKİSİNDE ayrı ayrı render edilmek yerine
 * `app/customers/_layout.tsx` bu component'i BİR KEZ giydiriyor; ekranlar
 * arası geçişte rail unmount OLMUYOR (Tur 1a'da `CustomersScreen`in kendi
 * içinde render ettiği rail + `railWidth` hesaplaması buraya taşındı, ikinci
 * bir kopyası `CustomerDetailScreen`e yazılmadı).
 */
export function CustomersShell({ children }: CustomersShellProps) {
  const [containerWidth, setContainerWidth] = useState(0);
  const railWidth = clampWidth(containerWidth, LAYOUT.customerRail);

  function handleLayout(event: LayoutChangeEvent) {
    setContainerWidth(event.nativeEvent.layout.width);
  }

  return (
    <View className="flex-1 flex-row bg-page" onLayout={handleLayout}>
      <View style={{ width: railWidth, overflow: 'hidden' }}>
        <CustomerRail />
      </View>

      <View className="flex-1 bg-surface">{children}</View>
    </View>
  );
}
