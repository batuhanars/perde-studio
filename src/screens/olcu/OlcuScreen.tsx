import { useState } from 'react';
import { type LayoutChangeEvent, View } from 'react-native';

import { clampGenislik, YERLESIM } from '../../theme/layout';
import { OdaListesi } from './components/OdaListesi';

/**
 * Ölçü Ekranı — Faz 0'ın tek ekranı. Sadece compose eder, domain state tutmaz
 * (domain verisi `olcuStore`'da).
 *
 * Üç parçalı düzen (contract §3): sol oda listesi · orta tuval · sağ özellik
 * paneli. G1'de orta ve sağ bölge boş yer tutucu — G3 ve G6 dolduracak. Sol ve
 * sağ bölge genişliği `onLayout` ile ölçülen kapsayıcı genişliğinden oranla
 * hesaplanır; bu yüzden dar ekranda sabit piksel çökmesi olmaz.
 */
export function OlcuScreen() {
  const [kapsayiciGenislik, setKapsayiciGenislik] = useState(0);

  function onDuzenLayout(olay: LayoutChangeEvent) {
    setKapsayiciGenislik(olay.nativeEvent.layout.width);
  }

  const odaListesiGenislik = clampGenislik(kapsayiciGenislik, YERLESIM.odaListesi);
  const ozellikPaneliGenislik = clampGenislik(kapsayiciGenislik, YERLESIM.ozellikPaneli);

  return (
    <View className="flex-1 flex-row bg-page" onLayout={onDuzenLayout}>
      <View style={{ width: odaListesiGenislik }}>
        <OdaListesi />
      </View>

      {/* Orta tuval — G3'te Skia geometri + ölçü katmanı burayı dolduracak. */}
      <View className="flex-1 bg-canvas" />

      {/* Sağ özellik paneli — G6'da ürün katmanı burayı dolduracak. */}
      <View className="border-l border-line bg-surface" style={{ width: ozellikPaneliGenislik }} />
    </View>
  );
}
