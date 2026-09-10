import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import type { SablonTanimi } from '../../../domain/sablon';
import { SablonOnizleme } from './SablonOnizleme';

interface SablonKartiProps {
  tanim: SablonTanimi;
  onSec: (tip: SablonTanimi['tip']) => void;
}

/**
 * Tek şablon kartı (contract §7d). Karta dokunmak **doğrudan pencereyi
 * oluşturur** — tasarımdaki gibi ayrı bir "Tuvale Ekle" adımı yok (bilinçli
 * sapma, contract §7d: seçim zaten sonradan değiştirilebilir).
 *
 * Sabit sütun sayısı yok: `flex-1 basis-[150px]` ile ebeveynin `flex-wrap`i
 * dar ekranda satırı kendiliğinden kaydırır, kart hiçbir zaman 150dp'nin
 * altına düşmez.
 */
export function SablonKarti({ tanim, onSec }: SablonKartiProps) {
  return (
    <Pressable
      onPress={() => onSec(tanim.tip)}
      className="flex-1 basis-[150px] items-center gap-2 rounded-lg border border-line bg-surface p-3"
    >
      <View className="h-[104px] w-full items-center justify-center rounded-md bg-canvas">
        <View style={{ width: 112, height: 76 }}>
          <SablonOnizleme tip={tanim.tip} />
        </View>
      </View>

      <AppText varyant="govde" className="text-center text-[17px] font-sans-bold">
        {tanim.ad}
      </AppText>
      <AppText varyant="altBaslik" className="text-center text-[12.5px] text-text-muted">
        {tanim.aciklama}
      </AppText>
    </Pressable>
  );
}
