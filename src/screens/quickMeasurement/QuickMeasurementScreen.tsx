import { useRouter } from 'expo-router';
import { useState } from 'react';
import { type LayoutChangeEvent, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { QuickOrder } from '../../domain/order';
import { paneCount, quickMissingCount, totalWidthAcrossGroups } from '../../domain/quickMeasurement';
import { useCustomerStore } from '../../store/customerStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { clampWidth, LAYOUT, withBottomInset } from '../../theme/layout';
import { AddGroupButton } from './components/AddGroupButton';
import { AutoCalcPanel } from './components/AutoCalcPanel';
import { QuickGroupCard } from './components/QuickGroupCard';
import { QuickMeasurementTopBar } from './components/QuickMeasurementTopBar';

interface QuickMeasurementScreenProps {
  order: QuickOrder;
}

/**
 * Hızlı Ölçü ekranı (Sipariş Akışı Tur 2d, contract §10f). Sadece compose
 * eder — domain state `measurementStore`da, hesaplar `quickMeasurement.ts`te.
 *
 * **`order` prop olarak GELİR, ekran kendi başına `orderId`den ARAMAZ.**
 * Sipariş nesnesini bulmak ve "yok ya da hızlı değil" korumasını uygulamak
 * route dosyasının işi (`app/quick-measurement/[orderId].tsx`, contract
 * §10d) — `/measurement`in aksine bu ekran doğrudan `QuickOrder` alıyor,
 * çünkü grup/göz eylemlerinin hepsi zaten `orderId`yi açıkça istiyor
 * (contract §10i), ekranın kendisi de aynı disiplinle çalışıyor.
 *
 * **Rail yok** (contract §10f). Sol tarafta kaydırılabilir grup listesi,
 * sağda sabit `AutoCalcPanel` — Faz 0'ın üç parçalı düzenine benzer ama sol
 * oda listesi yok, iki parçalı.
 *
 * **Grup listesinin alt boşluğu cihazın güvenli alanını hesaba katar**
 * (contract §12a/§12d: ölçü ekranındaki "+ Oda Ekle" ile aynı kök neden —
 * liste sonuna kadar kaydırılınca "+ Grup Ekle" sistem gezinme çubuğunun
 * altında kalabilir). Tek düzeltme `theme/layout.ts`teki `withBottomInset`,
 * `ScrollView`in `contentContainerStyle`ine uygulanıyor — `AutoCalcPanel`
 * (sağ panel) PM'in "temiz çıkanlar" bulgusundaki `PropertiesPanel` ile aynı
 * yapıda (kısa içerik, barın çok üstünde bitiyor), bu yüzden dokunulmadı.
 */
export function QuickMeasurementScreen({ order }: QuickMeasurementScreenProps) {
  const router = useRouter();
  const customerName = useCustomerStore(
    (state) => state.customers.find((customer) => customer.id === order.customerId)?.name ?? ''
  );
  const addQuickGroup = useMeasurementStore((state) => state.addQuickGroup);
  const insetBottom = useSafeAreaInsets().bottom;

  const [containerWidth, setContainerWidth] = useState(0);
  function handleLayout(event: LayoutChangeEvent) {
    setContainerWidth(event.nativeEvent.layout.width);
  }

  const missingCount = quickMissingCount(order.groups);
  const missingText = missingCount > 0 ? `${missingCount} ölçü eksik` : null;

  const panelWidth = clampWidth(containerWidth, LAYOUT.autoCalcPanel);

  return (
    <View className="flex-1 bg-canvas">
      <QuickMeasurementTopBar
        onBack={() => router.back()}
        customerName={customerName}
        orderNumber={order.number}
        missingText={missingText}
      />

      <View className="flex-1 flex-row" onLayout={handleLayout}>
        <ScrollView
          className="flex-1"
          contentContainerClassName="gap-3.5 pt-[18px] pl-6 pr-5"
          contentContainerStyle={{ paddingBottom: withBottomInset(18, insetBottom) }}
        >
          {order.groups.map((group) => (
            <QuickGroupCard key={group.id} orderId={order.id} group={group} />
          ))}

          <AddGroupButton onPress={() => addQuickGroup(order.id)} />
        </ScrollView>

        <View style={{ width: panelWidth }}>
          <AutoCalcPanel paneCount={paneCount(order.groups)} totalWidth={totalWidthAcrossGroups(order.groups)} />
        </View>
      </View>
    </View>
  );
}
