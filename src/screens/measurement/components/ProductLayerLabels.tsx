import { View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import type { LayerPlacement } from './productLayerGeometry';

/** Etiketin şeklin üst kenarından uzaklığı (dp) — ölçü çipleri ortada durur, etiketle çakışmasın. */
const LABEL_TOP_OFFSET = 6;

interface ProductLayerLabelsProps {
  placements: readonly LayerPlacement[];
  /** Katman id → panel etiketi ("Sol Fon", "Stor 2" …) — `productLayerLabels`ten. */
  labels: ReadonlyMap<string, string>;
}

/**
 * Ürün katmanlarının etiketleri (F0-8 — contract §7i).
 *
 * Ayrı bir component, çünkü contract §1 kilitli kararı: **Skia şekil çizer, RN
 * yazı çizer.** Şekiller `ProductLayerShapes`ta, yazılar burada; ikisi de aynı
 * `productLayerPlacements` çıktısını kullanıyor, yani geometri iki yerde
 * hesaplanmıyor. Etiket şeklin ÜST kenarında durur: şeklin ortası ölçü
 * çiplerinin (§3g). Katmanlar dokunulabilir DEĞİL (`pointerEvents="none"`).
 *
 * Etiket stili tasarımdan (`Perde Olcu Ekrani.dc.html` satır 140, 206):
 * BÜYÜK HARF, harf aralığı `.1em` — büyük harfe çevirmeyi `AppText`in `label`
 * varyantı Türkçe kuralıyla yapıyor.
 */
export function ProductLayerLabels({ placements, labels }: ProductLayerLabelsProps) {
  return (
    <>
      {placements.map((placement) => (
        <View
          key={placement.id}
          pointerEvents="none"
          style={{
            position: 'absolute',
            left: placement.x,
            top: placement.y + LABEL_TOP_OFFSET,
            width: placement.width,
            alignItems: 'center',
          }}
        >
          <AppText
            variant="label"
            className="px-0.5 text-[12px] font-sans-bold tracking-[0.1em] text-text-secondary"
            numberOfLines={1}
          >
            {labels.get(placement.id) ?? ''}
          </AppText>
        </View>
      ))}
    </>
  );
}
