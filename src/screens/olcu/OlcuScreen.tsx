import { useState } from 'react';
import { type LayoutChangeEvent, View } from 'react-native';

import { useOlcuStore } from '../../store/olcuStore';
import { clampGenislik, YERLESIM } from '../../theme/layout';
import { OdaBasligi } from './components/OdaBasligi';
import { OdaListesi } from './components/OdaListesi';
import { TuvalIcerigi } from './components/TuvalIcerigi';

/**
 * Ölçü Ekranı — Faz 0'ın tek ekranı. Sadece compose eder, domain state tutmaz
 * (domain verisi `olcuStore`'da).
 *
 * Üç parçalı düzen (contract §3): sol oda listesi · orta tuval · sağ özellik
 * paneli. G1'de orta ve sağ bölge boş yer tutucu — G3 ve G6 dolduracak. Sol ve
 * sağ bölge genişliği `onLayout` ile ölçülen kapsayıcı genişliğinden oranla
 * hesaplanır; bu yüzden dar ekranda sabit piksel çökmesi olmaz.
 *
 * `odaklanacakOdaId`: "Oda Ekle" ile orta bölgedeki isim başlığı arasındaki
 * bağı burada kuruyoruz (contract §7b: ekleme sonrası isim alanı otomatik
 * odaklanır). Bu yalnız geçici UI durumu — domain store'a girmez (contract
 * §1) — bu yüzden `OdaListesi` ile `OdaBasligi` birbirini tanımadan,
 * `OlcuScreen` üzerinden haberleşiyor.
 *
 * Aynı mekanizma, oda satırındaki kalem ikonundan gelen "Adı Değiştir" için
 * de kullanılıyor (contract §7b-2) — yeni bir düzenleme yolu açmak yerine
 * odayı seçip aynı `odaklanacakOdaId` sinyalini veriyoruz.
 */
export function OlcuScreen() {
  const [kapsayiciGenislik, setKapsayiciGenislik] = useState(0);
  const [odaklanacakOdaId, setOdaklanacakOdaId] = useState<string | null>(null);

  const odaEkle = useOlcuStore((state) => state.odaEkle);
  const odaSec = useOlcuStore((state) => state.odaSec);

  function onDuzenLayout(olay: LayoutChangeEvent) {
    setKapsayiciGenislik(olay.nativeEvent.layout.width);
  }

  function odaEkleVeOdakla() {
    const id = odaEkle();
    setOdaklanacakOdaId(id);
  }

  /** Oda satırındaki kalemden "Adı Değiştir" — odayı seçer, aynı odaklanma sinyalini verir. */
  function adiDegistirIcinSecVeOdakla(id: string) {
    odaSec(id);
    setOdaklanacakOdaId(id);
  }

  const odaListesiGenislik = clampGenislik(kapsayiciGenislik, YERLESIM.odaListesi);
  const ozellikPaneliGenislik = clampGenislik(kapsayiciGenislik, YERLESIM.ozellikPaneli);

  return (
    <View className="flex-1 flex-row bg-page" onLayout={onDuzenLayout}>
      <View style={{ width: odaListesiGenislik }}>
        <OdaListesi onOdaEkle={odaEkleVeOdakla} onAdiDegistir={adiDegistirIcinSecVeOdakla} />
      </View>

      <View className="flex-1 bg-canvas">
        <OdaBasligi
          odaklanacakOdaId={odaklanacakOdaId}
          onOdaklandi={() => setOdaklanacakOdaId(null)}
        />
        <TuvalIcerigi />
        {/* Ölçekli render + ölçü katmanı — G3'ün işi. */}
      </View>

      {/* Sağ özellik paneli — G6'da ürün katmanı burayı dolduracak. */}
      <View className="border-l border-line bg-surface" style={{ width: ozellikPaneliGenislik }} />
    </View>
  );
}
