import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { gecerliOdaKodu } from '../../../lib/odaKodu';
import { DOKUNMA } from '../../../theme/layout';

/**
 * Ustanın kendi kısaltmaları (görüşme notundan, uydurma değil):
 * S1, S2, S.O, M, 4.O, B.Ç.O, K.Ç.O, Mescid, Arka Balkon.
 */
const HAZIR_ODA_KODLARI = ['S1', 'S2', 'S.O', 'M', '4.O', 'B.Ç.O', 'K.Ç.O', 'Mescid', 'Arka Balkon'];

interface OdaEkleProps {
  onEkle: (kod: string) => void;
}

/** Oda ekleme akışı: hazır çip + serbest metin. Metin girişi burada yalnız geçici UI durumu. */
export function OdaEkle({ onEkle }: OdaEkleProps) {
  const [metin, setMetin] = useState('');

  function serbestEkle() {
    const kod = gecerliOdaKodu(metin);
    if (kod === null) return;
    onEkle(kod);
    setMetin('');
  }

  return (
    <View className="gap-2 border-t border-line bg-surface-alt p-3">
      <View className="flex-row flex-wrap gap-2">
        {HAZIR_ODA_KODLARI.map((kod) => (
          <Pressable
            key={kod}
            onPress={() => onEkle(kod)}
            className="items-center justify-center rounded-full border border-primary-border bg-primary-light px-3"
            style={{ minHeight: DOKUNMA.satirMin }}
          >
            <AppText varyant="govde" className="text-primary-dark">
              {kod}
            </AppText>
          </Pressable>
        ))}
      </View>

      <View className="flex-row items-center gap-2">
        <TextInput
          value={metin}
          onChangeText={setMetin}
          onSubmitEditing={serbestEkle}
          placeholder="Başka oda…"
          returnKeyType="done"
          className="flex-1 rounded-md border border-line bg-surface px-3 font-sans text-base text-text"
          style={{ minHeight: DOKUNMA.satirMin }}
        />
        <Pressable
          onPress={serbestEkle}
          className="items-center justify-center rounded-md bg-primary px-4"
          style={{ minHeight: DOKUNMA.butonMin, maxHeight: DOKUNMA.butonMax }}
        >
          <AppText varyant="govde" className="font-semibold text-white">
            Ekle
          </AppText>
        </Pressable>
      </View>
    </View>
  );
}
