import { View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { chainObstacles, panelLabelSpot } from '@shared/drawing/labelPlacement';
import { panelLabelNeedsBackdrop } from '@shared/drawing/layerDetails';
import { toTurkishUpperCase } from '@shared/lib/text';
import { RUSTIK_KNOB_RADIUS_DP } from '@shared/drawing/patternGeometry';
import { SKIA_COLORS } from '../../../theme/skiaColors';
import { LABEL_BACKDROP_COLOR, LABEL_BACKDROP_RADIUS_DP } from '../../../theme/labelBackdrop';
import { CANVAS_LABEL_SEPARATOR, LABEL_HEIGHT_DP, LABEL_TOP_OFFSET, labelFits, labelLength, labelOrientation, type BodyRect, type CanvasLabel, type LayerPlacement, rustikLabel } from '@shared/drawing/productLayerGeometry';

interface ProductLayerLabelsProps {
  placements: readonly LayerPlacement[];
  /**
   * Katman id → tuval etiketi (`productCanvasLabel`): ad + sığıyorsa katmanın
   * kendi ölçüsü (Küçük Tur T1). `text` sığma, yerleşim ve not işaretiyle ortak.
   */
  labels: ReadonlyMap<string, CanvasLabel>;
  /** Zincirle kesişen tül/güneşlik etiketini kaydırmak için gövdenin alt kenarı (E3). */
  body: Pick<BodyRect, 'bottom'>;
}

/**
 * Etiket metni: ad `label` stilinde, ölçü kısmı aynı yazı tipinde ve ana yazı rengi `text-text` (Teslim Z: soluk değil).
 * `backdrop` (yalnız kutu etiketi) yazının arkasına yarı saydam beyaz zemin koyar.
 */
function LabelText({ label, className, backdrop = false }: { label: CanvasLabel; className: string; backdrop?: boolean }) {
  const content = <LabelContent label={label} className={className} />;
  if (!backdrop) return content;
  return <View style={{ backgroundColor: LABEL_BACKDROP_COLOR, borderRadius: LABEL_BACKDROP_RADIUS_DP }}>{content}</View>;
}

function LabelContent({ label, className }: { label: CanvasLabel; className: string }) {
  if (label.stacked === true && label.measure !== null) {
    // İki satır (Revize T4): ad, altında ölçü; her satır `LABEL_HEIGHT_DP` yüksekliğinde.
    return (
      <View style={{ alignItems: 'center' }}>
        <View style={{ height: LABEL_HEIGHT_DP, justifyContent: 'center' }}>
          <AppText variant="label" className={className} numberOfLines={1}>
            {toTurkishUpperCase(label.name)}
          </AppText>
        </View>
        <View style={{ height: LABEL_HEIGHT_DP, justifyContent: 'center' }}>
          <AppText variant="label" className="text-[12px] font-sans-bold tracking-[0.1em] text-text" numberOfLines={1}>
            {label.measure}
          </AppText>
        </View>
      </View>
    );
  }
  return (
    <AppText variant="label" className={className} numberOfLines={1}>
      {toTurkishUpperCase(label.name)}
      {label.measure !== null && (
        <AppText variant="label" className="text-[12px] font-sans-bold tracking-[0.1em] text-text">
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
export function ProductLayerLabels({ placements, labels, body }: ProductLayerLabelsProps) {
  const chains = chainObstacles(placements, body);
  return (
    <>
      {placements.map((placement) => {
        if (placement.type === 'rustik') {
          // Rustik etiketi (Teslim AZ): çubuğun altında rustik zeminli kutu; yazı RN katmanında (diğer etiketler gibi).
          const rustik = rustikLabel(placement, RUSTIK_KNOB_RADIUS_DP);
          if (rustik === null) return null;
          return (
            <View
              key={placement.id}
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: rustik.left,
                top: rustik.top,
                width: rustik.right - rustik.left,
                height: rustik.bottom - rustik.top,
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: SKIA_COLORS.rustik,
                borderRadius: LABEL_BACKDROP_RADIUS_DP,
                opacity: placement.included ? 1 : 0.4,
              }}
            >
              <AppText variant="label" className="text-[12px] font-sans-bold tracking-[0.1em] text-white" numberOfLines={1}>
                {rustik.text}
              </AppText>
            </View>
          );
        }
        const label = labels.get(placement.id) ?? { name: '', measure: null, text: '' };
        if (label.name === '') return null; // etiket sütununda yeri olmayan satır (C4-d)
        const textClass = `px-0.5 text-[12px] font-sans-bold tracking-[0.1em] ${placement.type === 'fon' ? 'text-fon-fg' : 'text-text-secondary'}`;

        if (placement.shape === 'box') {
          // Mekanik: yatay sığıyorsa yatay; sığmıyorsa −90° dikey, kutunun içinde
          // ortalı (aşağıdan yukarı okunur); o da sığmıyorsa gizli (§3g-3 düzeltmesi).
          const twoLineVertical = label.vertical === true && label.stacked === true && label.measure !== null;
          const orientation = twoLineVertical ? 'vertical' : labelOrientation(label.text, placement.width, placement.height);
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
                <LabelText label={label} className={textClass} backdrop />
              </View>
            );
          }
          // Dikey: kutu yüksekliği kadar geniş bir satır, ortasından −90° döndürülür.
          const centerY = placement.y + placement.height / 2;
          // İki satır dikey (Revize AV1): kap yüksekliği iki satır; ad solda, ölçü sağda (−90° sonrası).
          const lineCount = twoLineVertical ? 2 : 1;
          return (
            <View
              key={placement.id}
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: centerX - placement.height / 2,
                top: centerY - (LABEL_HEIGHT_DP * lineCount) / 2,
                width: placement.height,
                height: LABEL_HEIGHT_DP * lineCount,
                alignItems: 'center',
                justifyContent: 'center',
                transform: [{ rotate: '-90deg' }],
              }}
            >
              <LabelText label={label} className={textClass} backdrop />
            </View>
          );
        }

        // Panel (tül, fon): etiket alanına (fonda etiket hizasındaki genişlik, §3i-E3/3)
        // yatay sığıyorsa gösterilir, sığmıyorsa gizli.
        if (!labelFits(label.text, placement.labelWidth)) return null;
        // Tül/güneşlik etiketi zincirle kesişirse dilimi içinde kayar ya da alt satıra iner (E3).
        const length = labelLength(label.text);
        const spot = panelLabelSpot(placement, length, chains, body, label.stacked === true ? 2 : 1);
        return (
          <View
            key={placement.id}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: spot.cx - length / 2,
              top: spot.top,
              width: length,
              alignItems: 'center',
            }}
          >
            {/* Renkli tül/güneşlikte kutu etiketindeki mevcut zemin (Revize AQ/9): koyu renkte okunur kalır. */}
            <LabelText label={label} className={textClass} backdrop={panelLabelNeedsBackdrop(placement)} />
          </View>
        );
      })}
    </>
  );
}
