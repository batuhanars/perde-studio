import { View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { toTurkishUpperCase } from '../../../lib/text';
import { CANVAS_LABEL_SEPARATOR, LABEL_HEIGHT_DP, LABEL_TOP_OFFSET, labelFits, labelOrientation, type CanvasLabel, type LayerPlacement } from '../../../drawing/productLayerGeometry';

interface ProductLayerLabelsProps {
  placements: readonly LayerPlacement[];
  /**
   * Katman id → tuval etiketi (`productCanvasLabel`): ad + sığıyorsa katmanın
   * kendi ölçüsü (Küçük Tur T1). `text` sığma, yerleşim ve not işaretiyle ortak.
   */
  labels: ReadonlyMap<string, CanvasLabel>;
}

/** Etiket metni: ad `label` stilinde, ölçü kısmı aynı yazı tipinde ama `text-text-muted` (mevcut token). */
function LabelText({ label, className }: { label: CanvasLabel; className: string }) {
  return (
    <AppText variant="label" className={className} numberOfLines={1}>
      {toTurkishUpperCase(label.name)}
      {label.measure !== null && (
        <AppText variant="label" className="text-[12px] font-sans-bold tracking-[0.1em] text-text-muted">
          {`${CANVAS_LABEL_SEPARATOR}${label.measure}`}
        </AppText>
      )}
    </AppText>
  );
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
        const label = labels.get(placement.id) ?? { name: '', measure: null, text: '' };
        if (label.name === '') return null; // etiket sütununda yeri olmayan satır (C4-d)
        const textClass = 'px-0.5 text-[12px] font-sans-bold tracking-[0.1em] text-text-secondary';

        if (placement.shape === 'box') {
          // Mekanik: yatay sığıyorsa yatay; sığmıyorsa −90° dikey, kutunun içinde
          // ortalı (aşağıdan yukarı okunur); o da sığmıyorsa gizli (§3g-3 düzeltmesi).
          const orientation = labelOrientation(label.text, placement.width, placement.height);
          if (orientation === 'hidden') return null;
          const centerX = placement.x + placement.width / 2;
          if (orientation === 'horizontal') {
            return (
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
                <LabelText label={label} className={textClass} />
              </View>
            );
          }
          // Dikey: kutu yüksekliği kadar geniş bir satır, ortasından −90° döndürülür.
          const centerY = placement.y + placement.height / 2;
          return (
            <View
              key={placement.id}
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: centerX - placement.height / 2,
                top: centerY - LABEL_HEIGHT_DP / 2,
                width: placement.height,
                height: LABEL_HEIGHT_DP,
                alignItems: 'center',
                justifyContent: 'center',
                transform: [{ rotate: '-90deg' }],
              }}
            >
              <LabelText label={label} className={textClass} />
            </View>
          );
        }

        // Panel (tül, fon): etiket alanına (fonda etiket hizasındaki genişlik, §3i-E3/3)
        // yatay sığıyorsa gösterilir, sığmıyorsa gizli.
        if (!labelFits(label.text, placement.labelWidth)) return null;
        return (
          <View
            key={placement.id}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: placement.labelX,
              top: placement.labelTop,
              width: placement.labelWidth,
              alignItems: 'center',
            }}
          >
            <LabelText label={label} className={textClass} />
          </View>
        );
      })}
    </>
  );
}
