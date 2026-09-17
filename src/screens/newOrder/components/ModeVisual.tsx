import { View } from 'react-native';

import type { OrderMode } from '../../../domain/order';

/** Görsel alanın yüksekliği (contract §10e: "yükseklik 186"). */
const VISUAL_AREA_HEIGHT = 186;

/**
 * Tasarımın referans çerçevesi (contract §10e: "ortasında 250x120 temsili
 * şekil kutusu") — şekillerin KENDİ konum/boyutları bu çerçeveye göre
 * verilmiş. Piksel sabiti yazılmaz (CLAUDE.md kural 7): her koordinat bu
 * çerçeveye oranlanıp YÜZDE olarak uygulanıyor, böylece kutu kart
 * genişliğine göre oranla ölçekleniyor (contract: "kart daralınca taşmaz").
 */
const REFERENCE_WIDTH = 250;
const REFERENCE_HEIGHT = 120;

/** Referans çerçevesinin görsel alan içindeki oranı — DEV kararı (contract sayı vermiyor, yalnız "ortasında" diyor). */
const FRAME_WIDTH_RATIO = 0.86;
const FRAME_ASPECT_RATIO = REFERENCE_WIDTH / REFERENCE_HEIGHT;

function pct(value: number, total: number): `${number}%` {
  return `${(value / total) * 100}%`;
}

interface ReferenceRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Detaylı ölçü kartının üç dikdörtgeni (contract §10e). */
const DETAILED_SHAPES: ReadonlyArray<ReferenceRect & { borderColor: string; backgroundColor: string }> = [
  { x: 12, y: 10, width: 130, height: 96, borderColor: '#14201F', backgroundColor: '#FFFFFF' },
  { x: 150, y: 26, width: 88, height: 80, borderColor: '#55686A', backgroundColor: '#FFFFFF' },
  { x: 44, y: 36, width: 66, height: 44, borderColor: '#0E7C73', backgroundColor: '#EAF4F3' },
];

/** Hızlı ölçü kartının üç şeridi (contract §10e). */
const QUICK_STRIPES: ReadonlyArray<ReferenceRect & { borderColor: string; backgroundColor: string }> = [
  { x: 14, y: 14, width: 222, height: 26, borderColor: '#BCDCD8', backgroundColor: '#EAF4F3' },
  { x: 14, y: 50, width: 222, height: 26, borderColor: '#DFE5E6', backgroundColor: '#F1F4F4' },
  { x: 14, y: 86, width: 222, height: 26, borderColor: '#DFE5E6', backgroundColor: '#F1F4F4' },
];

interface ModeVisualProps {
  mode: OrderMode;
}

/**
 * Mod kartının temsili görsel alanı (Sipariş Akışı Tur 2c, contract §10e).
 * **Statik süs** — usta buraya dokunmaz, tıklanabilir bir öğe taşımaz. Skia
 * gerekmiyor (contract: "`View` yeter, Skia gerekmez"), sade `View`lerle
 * çizilir.
 */
export function ModeVisual({ mode }: ModeVisualProps) {
  const shapes = mode === 'detailed' ? DETAILED_SHAPES : QUICK_STRIPES;

  return (
    <View
      className="items-center justify-center overflow-hidden rounded-xl border border-line-softer bg-surface"
      style={{ height: VISUAL_AREA_HEIGHT }}
    >
      <View
        style={{
          width: `${FRAME_WIDTH_RATIO * 100}%`,
          aspectRatio: FRAME_ASPECT_RATIO,
        }}
      >
        {shapes.map((shape, index) => (
          <View
            key={index}
            style={{
              position: 'absolute',
              left: pct(shape.x, REFERENCE_WIDTH),
              top: pct(shape.y, REFERENCE_HEIGHT),
              width: pct(shape.width, REFERENCE_WIDTH),
              height: pct(shape.height, REFERENCE_HEIGHT),
              borderRadius: mode === 'quick' ? 6 : 0,
              borderWidth: mode === 'quick' ? 1 : 2,
              borderColor: shape.borderColor,
              backgroundColor: shape.backgroundColor,
            }}
          />
        ))}
      </View>
    </View>
  );
}
