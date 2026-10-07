import { View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { labelFits, type LayerPlacement } from './productLayerGeometry';

/** Etiketin şeklin üst kenarından uzaklığı (dp) — ölçü çipleri ortada durur, etiketle çakışmasın. */
const LABEL_TOP_OFFSET = 6;

interface ProductLayerLabelsProps {
  placements: readonly LayerPlacement[];
  /** Katman id → kısa tip adı ("Fon", "Stor" …) — `productTypeLabel`den; numara/taraf yok (§3g-3). */
  labels: ReadonlyMap<string, string>;
}

/**
 * Ürün katmanlarının etiketleri (F0-8 — contract §7i).
 *
 * Ayrı bir component, çünkü contract §1 kilitli kararı: **Skia şekil çizer, RN
 * yazı çizer.** Şekiller `ProductLayerShapes`ta, yazılar burada; ikisi de aynı
 * `productLayerPlacements` çıktısını kullanıyor, yani geometri iki yerde
 * hesaplanmıyor. Etiket şeklin ÜST kenarında durur. Katmanlar dokunulabilir
 * DEĞİL (`pointerEvents="none"`); ölçüler sağ panelden girilir (§3g-2/1).
 *
 * Etiket stili tasarımdan (`Perde Olcu Ekrani.dc.html` satır 140, 206):
 * BÜYÜK HARF, harf aralığı `.1em` — büyük harfe çevirmeyi `AppText`in `label`
 * varyantı Türkçe kuralıyla yapıyor.
 */
export function ProductLayerLabels({ placements, labels }: ProductLayerLabelsProps) {
  return (
    <>
      {placements.map((placement) => {
        const label = labels.get(placement.id) ?? '';
        // Etiket kendi alanına (panelde şekil, mekanikte dilim) sığmıyorsa hiç
        // gösterilmez: kesik ya da komşuya taşan metin olmaz (§3g-2).
        if (!labelFits(label, placement.labelSpace)) return null;
        // Etiket şeklin yatay ortasında; mekanikte dilim kutudan geniş olduğu için
        // alan dilimin genişliği kadar, kutunun ortasına hizalı.
        const left = placement.x + placement.width / 2 - placement.labelSpace / 2;
        return (
          <View
            key={placement.id}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left,
              top: placement.y + LABEL_TOP_OFFSET,
              width: placement.labelSpace,
              alignItems: 'center',
            }}
          >
            <AppText
              variant="label"
              className="px-0.5 text-[12px] font-sans-bold tracking-[0.1em] text-text-secondary"
              numberOfLines={1}
            >
              {label}
            </AppText>
          </View>
        );
      })}
    </>
  );
}
