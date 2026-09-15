import { View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { productTypeLabel } from '../../../domain/product';
import type { LayerPlacement } from './productLayerGeometry';

/** Korniş etiketinin çizginin altına düştüğü mesafe (dp). */
const RAIL_LABEL_OFFSET = 6;

/**
 * Dikey panel etiketinin panelin ÜSTÜNDEN oranı.
 *
 * Ortada değil, çünkü kavis işaretinin "KAVİS" etiketi gövdenin ~%38
 * yüksekliğinde duruyor ve panel etiketi ortada olduğunda ikisi üst üste
 * biniyordu (sahibi 2026-09-11'de "göze batan bozukluk" olarak işaret etti,
 * cihazda doğrulandı). Kutu etiketleri (stor/plise) ortada kalıyor — onlar
 * kutunun içinde ve yatayda kavis etiketiyle çakışmıyorlar.
 */
const PANEL_LABEL_TOP_RATIO = 0.18;

interface ProductLayerLabelsProps {
  placements: readonly LayerPlacement[];
}

/**
 * Ürün katmanlarının etiketleri (F0-8 — contract §7i).
 *
 * Ayrı bir component, çünkü contract §1 kilitli kararı: **Skia şekil çizer, RN
 * yazı çizer.** Şekiller `ProductLayerShapes`ta, yazılar burada; ikisi de aynı
 * `productLayerPlacements` çıktısını kullanıyor, yani geometri iki yerde
 * hesaplanmıyor.
 *
 * Etiket stili tasarımdan (`Perde Olcu Ekrani.dc.html` satır 140, 206):
 * 14/700, BÜYÜK HARF, harf aralığı `.1em`. Katmanlar tuvalde dokunulabilir
 * DEĞİL — ekleme/silme sağ panelde (F0-10'un "sayının asıl düzenleme yeri
 * tuval" kuralı ÖLÇÜLER için; katmanın kendisi bir ölçü değil). Bu yüzden
 * `pointerEvents="none"`.
 */
export function ProductLayerLabels({ placements }: ProductLayerLabelsProps) {
  return (
    <>
      {placements.map((placement) => {
        // Büyük harfe çevirme artık burada değil — `AppText`in `label`
        // varyantı bunu render anında Türkçe kuralıyla (`toTurkishUpperCase`)
        // kendisi yapıyor (contract §7b-2 madde 2, Rule of Three: bu üçüncü
        // kullanım yeriydi, ortak fonksiyona taşındı).
        const label = productTypeLabel(placement.type);

        if (placement.shape === 'rail') {
          return (
            <View
              key={placement.id}
              pointerEvents="none"
              style={{
                position: 'absolute',
                left: placement.x,
                top: placement.y + RAIL_LABEL_OFFSET,
                width: placement.width,
                alignItems: 'center',
              }}
            >
              <AppText
                variant="label"
                className="rounded bg-white/80 px-1 text-[11px] font-sans-bold tracking-[0.1em] text-text-muted"
                numberOfLines={1}
              >
                {label}
              </AppText>
            </View>
          );
        }

        return (
          <View
            key={placement.id}
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: placement.x,
              top: placement.y,
              width: placement.width,
              height: placement.height,
              alignItems: 'center',
              justifyContent: placement.shape === 'panel' ? 'flex-start' : 'center',
              paddingTop: placement.shape === 'panel' ? placement.height * PANEL_LABEL_TOP_RATIO : 0,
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
