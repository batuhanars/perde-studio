import { Group, Path, Skia } from '@shopify/react-native-skia';

import { SKIA_COLORS } from '../../../theme/skiaColors';
import type { BodyRect } from './productLayerGeometry';

/** Pencere hattının kalınlığı (contract §7e: "pencere hattı 2px"). */
export const OUTLINE_STROKE = 2;

/** Üst kenar parçalarının boyu (tasarım satır 120: `height:11px`). */
export const EDGE_STUB_HEIGHT = 11;

/** Üst kenar parçaları arasındaki boşluk (tasarım satır 114: `gap:2px`). */
export const EDGE_STUB_GAP = 2;

interface WindowOutlineProps {
  body: BodyRect;
  /**
   * Parça sınırlarının x koordinatları — **n parça için n+1 değer**, ilki
   * gövdenin sol kenarı, sonuncusu sağ kenarı. Parçasız pencerede boş.
   */
  segmentBoundaries: readonly number[];
  /** Üst kenar parçalarının tavan çizgisinin y'si. */
  stubTop: number;
}

/**
 * Pencerenin hattı — Skia geometrisi (contract §7e).
 *
 * **Gövdenin üst kenarı yoktur.** Tasarımda bölünme, üst kenarın parça başına
 * 11px'lik ⊓ parçalara ayrılmasıyla anlatılıyor (aralarında 2px boşluk); gövde
 * bölünmemiş tek alan olarak kalıyor.
 *
 * Gerekçe (contract §7e): genişlik parçası bir **ölçüm aralığı**, mutlaka
 * fiziksel ayrı kanat değil. Bölünmemiş gövde ayrıca ürün katmanına (G6) ve
 * alt kenar işaretlerine (G7) temiz bir zemin bırakıyor.
 *
 * **Her şekil TEK `Path`.** Önce her kenar ayrı `Line`dı; iki sorun çıkardı
 * (sahibi 2026-09-11'de "çizgilerde bozukluk" diye işaret etti):
 *
 * 1. **Köşeler birleşmiyordu.** Skia çizgiyi düz uçla (butt cap) bitiriyor,
 *    iki dik çizginin buluştuğu köşede kalınlık kadar bir çentik kalıyordu.
 *    Tek yol (`Path`) köşeyi gönye (miter) ile birleştirir.
 * 2. **Dış ⊓ parçaları gövde kenarıyla hizasızdı.** Boşluk payı her parçanın
 *    İKİ yanından düşülüyordu, oysa payın yeri yalnız parçalar ARASI. Bu,
 *    ilk parçanın sol duvarını ve son parçanın sağ duvarını gövde kenarından
 *    1px içeri kaydırıyor, üst köşelerde basamak yapıyordu.
 */
export function WindowOutline({ body, segmentBoundaries, stubTop }: WindowOutlineProps) {
  const bodyPath = Skia.Path.Make();
  bodyPath.moveTo(body.left, body.top);
  bodyPath.lineTo(body.left, body.bottom);
  bodyPath.lineTo(body.right, body.bottom);
  bodyPath.lineTo(body.right, body.top);

  const stubPath = Skia.Path.Make();
  for (let index = 0; index + 1 < segmentBoundaries.length; index += 1) {
    const isFirst = index === 0;
    const isLast = index + 2 === segmentBoundaries.length;
    // Boşluk payı YALNIZ parçalar arasında: dış kenarlar gövdeye yapışır.
    const left = segmentBoundaries[index] + (isFirst ? 0 : EDGE_STUB_GAP / 2);
    const right = segmentBoundaries[index + 1] - (isLast ? 0 : EDGE_STUB_GAP / 2);
    if (right <= left) continue;

    stubPath.moveTo(left, body.top);
    stubPath.lineTo(left, stubTop);
    stubPath.lineTo(right, stubTop);
    stubPath.lineTo(right, body.top);
  }

  return (
    <Group style="stroke" strokeWidth={OUTLINE_STROKE} color={SKIA_COLORS.frame} strokeJoin="miter">
      {/* Gövde: sol + alt + sağ. ÜST KENAR YOK — onu ⊓ parçalar çizer. */}
      <Path path={bodyPath} />
      {/* Üst kenar, parça başına ⊓. Aradaki 2px boşluk bölünmeyi anlatan tek işaret. */}
      <Path path={stubPath} />
    </Group>
  );
}
