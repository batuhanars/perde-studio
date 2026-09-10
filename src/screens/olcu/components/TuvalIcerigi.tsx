import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { SABLONLAR } from '../../../domain/sablon';
import type { SablonTipi } from '../../../domain/types';
import { useOlcuStore } from '../../../store/olcuStore';
import { DOKUNMA } from '../../../theme/layout';
import { SablonSecici } from './SablonSecici';

/**
 * Orta tuval alanının G2 içeriği: "Pencere Ekle" tetikleyicisi, şablon
 * seçici ve seçili odanın pencerelerinin **basit** bir listesi.
 *
 * Ölçekli render, gerçek geometri G3'ün işi (contract §7d "YAPMAYACAKLARIN")
 * — burada yalnız pencerenin var olduğu görünsün diye düz bir liste var.
 *
 * Şablon seçicinin açık/kapalı durumu yalnız bu component'e ait geçici UI
 * durumu; başka hiçbir component bunu bilmesi gerekmediği için `OlcuScreen`
 * üzerinden geçirilmiyor (contract §1: domain dışı state ekranın üstüne
 * taşınmaz, yalnız gerektiği yerde tutulur).
 */
export function TuvalIcerigi() {
  const seciliOda = useOlcuStore((state) => state.odalar.find((oda) => oda.id === state.seciliOdaId) ?? null);
  const pencereEkle = useOlcuStore((state) => state.pencereEkle);

  const [seciciAcik, setSeciciAcik] = useState(false);

  if (!seciliOda) return null;

  function sablonSecildi(tip: SablonTipi) {
    pencereEkle(tip);
  }

  return (
    <View className="gap-3 p-4">
      <Pressable
        onPress={() => setSeciciAcik(true)}
        className="flex-row items-center justify-center gap-2 self-start rounded-md bg-primary px-4"
        style={{ minHeight: DOKUNMA.butonMin, maxHeight: DOKUNMA.butonMax }}
      >
        <MaterialIcons name="add" size={20} className="text-white" />
        <AppText varyant="govde" className="font-sans-semibold text-white">
          Pencere Ekle
        </AppText>
      </Pressable>

      {seciliOda.pencereler.map((pencere, index) => {
        const tanim = SABLONLAR.find((s) => s.tip === pencere.sablonTipi);
        return (
          <View key={pencere.id} className="rounded-md border border-line bg-surface p-3">
            <AppText varyant="govde">
              Pencere {index + 1} · {tanim?.ad ?? pencere.sablonTipi}
            </AppText>
            <AppText varyant="altBaslik">{pencere.genislikParcalari.length} parça</AppText>
          </View>
        );
      })}

      <SablonSecici
        visible={seciciAcik}
        onKapat={() => setSeciciAcik(false)}
        onSec={sablonSecildi}
      />
    </View>
  );
}
