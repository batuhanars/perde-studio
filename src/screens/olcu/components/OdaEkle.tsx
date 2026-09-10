import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { DOKUNMA } from '../../../theme/layout';

interface OdaEkleProps {
  onEkle: () => void;
}

/**
 * Oda ekleme — tek dokunuş, hiçbir şey sormaz (contract §7b, sahibi kararı
 * 2026-09-10). Metin girişi, hazır kod çipi, modal yok; oda anında `Oda N`
 * adıyla oluşur ve seçili olur. İsimlendirme sonradan, orta tuval alanının
 * üstündeki başlıktan yapılır (`OdaBasligi`).
 *
 * Görünüm design/dc/Perde Olcu Ekrani.dc.html satır 73-76'dan (PM ölçtü):
 * sol panelin altında ayrı bölme, üstünde ince ayırıcı; buton tam genişlik,
 * kesikli kenarlıklı, "+" ve "Oda Ekle" yan yana. `border-line-softer`
 * ayırıcı için tasarımın #E6EBEC'ine en yakın mevcut token (bkz. `oda-ekle-*`
 * için tailwind.config.js — o iki ton palette'te olmadığı için yeni açıldı).
 */
export function OdaEkle({ onEkle }: OdaEkleProps) {
  return (
    <View className="border-t border-line-softer pb-4 pt-3 px-3.5">
      <Pressable
        onPress={onEkle}
        className="flex-row items-center justify-center gap-2 rounded-xl border-2 border-dashed border-oda-ekle-border bg-oda-ekle-bg"
        style={{ minHeight: DOKUNMA.butonMin, maxHeight: DOKUNMA.butonMax }}
      >
        <AppText varyant="govde" className="font-sans-bold text-lg text-primary-dark">
          +
        </AppText>
        <AppText varyant="govde" className="font-sans-bold text-primary-dark">
          Oda Ekle
        </AppText>
      </Pressable>
    </View>
  );
}
