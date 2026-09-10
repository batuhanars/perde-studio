import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { gecerliOdaKodu } from '../../../lib/odaKodu';
import { DOKUNMA } from '../../../theme/layout';

interface OdaEkleProps {
  onEkle: (kod: string) => void;
}

/**
 * Oda ekleme akışı: yalnız serbest metin girişi + Ekle butonu.
 *
 * Sahibi kararı (contract §7b, 2026-09-10): hazır oda kodu çipleri kaldırıldı.
 * Perdeci zaten odaları manuel giriyor; hazır butonlar gereksiz yer kaplıyordu.
 * Metin girişi burada yalnız geçici UI durumu, domain verisi değil.
 */
export function OdaEkle({ onEkle }: OdaEkleProps) {
  const [metin, setMetin] = useState('');

  function ekle() {
    const kod = gecerliOdaKodu(metin);
    if (kod === null) return;
    onEkle(kod);
    setMetin('');
  }

  return (
    <View className="flex-row items-center gap-2 border-t border-line bg-surface-alt p-3">
      <TextInput
        value={metin}
        onChangeText={setMetin}
        onSubmitEditing={ekle}
        placeholder="Oda adı"
        returnKeyType="done"
        className="flex-1 rounded-md border border-line bg-surface px-3 font-sans text-base text-text"
        style={{ minHeight: DOKUNMA.satirMin }}
      />
      <Pressable
        onPress={ekle}
        className="items-center justify-center rounded-md bg-primary px-4"
        style={{ minHeight: DOKUNMA.butonMin, maxHeight: DOKUNMA.butonMax }}
      >
        <AppText varyant="govde" className="font-sans-semibold text-white">
          Ekle
        </AppText>
      </Pressable>
    </View>
  );
}
