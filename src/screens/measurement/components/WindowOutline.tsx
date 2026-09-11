import { Group, Line } from '@shopify/react-native-skia';

import { SKIA_COLORS } from '../../../theme/skiaColors';
import type { BodyRect } from './productLayerGeometry';

/** Pencere hattının kalınlığı (contract §7e: "pencere hattı 2px"). */
export const OUTLINE_STROKE = 2;

/** Üst kenar parçalarının boyu (tasarım satır 120: `height:11px`). */
export const EDGE_STUB_HEIGHT = 11;

/** Üst kenar parçaları arasındaki boşluk (tasarım satır 114: `gap:2px`). */
export const EDGE_STUB_GAP = 2;

/** Tek bir üst kenar parçasının yatay aralığı. */
export interface EdgeStub {
  key: string;
  left: number;
  right: number;
}

interface WindowOutlineProps {
  body: BodyRect;
  /** Üst kenar parçaları — genişlik parçası başına bir tane. */
  edgeStubs: readonly EdgeStub[];
  /** Üst kenar parçalarının tavan çizgisinin y'si. */
  stubTop: number;
}

/**
 * Pencerenin hattı — Skia geometrisi (contract §7e).
 *
 * **Gövdenin üst kenarı yoktur.** Tasarımda bölünme, üst kenarın parça başına
 * 11px'lik ⊓ parçalara ayrılmasıyla anlatılıyor (aralarında 2px boşluk); gövde
 * bölünmemiş tek alan olarak kalıyor. G3 burada hem tam boy dikey ayırıcı hem
 * kapalı bir üst kenar çiziyordu, G5b'de tasarıma göre düzeltildi.
 *
 * Gerekçe (contract §7e): genişlik parçası bir **ölçüm aralığı**, mutlaka
 * fiziksel ayrı kanat değil — tam boy çizgi olmayan bir kanat varmış gibi
 * gösteriyordu. Bölünmemiş gövde ayrıca ürün katmanına (G6) ve alt kenar
 * işaretlerine (G7) temiz bir zemin bırakıyor.
 *
 * Ayrı dosya: `WindowFrame` 300 satırı geçince hattın geometrisi oradan
 * çıkarıldı — `WindowFrame` artık yalnız compose ediyor, çizen taraflar
 * (`WindowOutline`, `ProductLayerShapes`, `MarkShapes`, `HeightColumn`) kendi
 * dosyalarında.
 */
export function WindowOutline({ body, edgeStubs, stubTop }: WindowOutlineProps) {
  return (
    <Group>
      {/* Gövde: sol + alt + sağ. ÜST KENAR YOK — onu ⊓ parçalar çizer. */}
      <Line
        p1={{ x: body.left, y: body.top }}
        p2={{ x: body.left, y: body.bottom }}
        color={SKIA_COLORS.frame}
        strokeWidth={OUTLINE_STROKE}
      />
      <Line
        p1={{ x: body.left, y: body.bottom }}
        p2={{ x: body.right, y: body.bottom }}
        color={SKIA_COLORS.frame}
        strokeWidth={OUTLINE_STROKE}
      />
      <Line
        p1={{ x: body.right, y: body.bottom }}
        p2={{ x: body.right, y: body.top }}
        color={SKIA_COLORS.frame}
        strokeWidth={OUTLINE_STROKE}
      />

      {/* Üst kenar, parça başına ⊓: sol duvar · tavan · sağ duvar.
          Parçalar arasındaki 2px boşluk bölünmeyi anlatan tek işaret. */}
      {edgeStubs.map((stub) => [
        <Line
          key={`${stub.key}-top`}
          p1={{ x: stub.left, y: stubTop }}
          p2={{ x: stub.right, y: stubTop }}
          color={SKIA_COLORS.frame}
          strokeWidth={OUTLINE_STROKE}
        />,
        <Line
          key={`${stub.key}-left`}
          p1={{ x: stub.left, y: stubTop }}
          p2={{ x: stub.left, y: body.top }}
          color={SKIA_COLORS.frame}
          strokeWidth={OUTLINE_STROKE}
        />,
        <Line
          key={`${stub.key}-right`}
          p1={{ x: stub.right, y: stubTop }}
          p2={{ x: stub.right, y: body.top }}
          color={SKIA_COLORS.frame}
          strokeWidth={OUTLINE_STROKE}
        />,
      ])}
    </Group>
  );
}
