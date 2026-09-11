import { Canvas, Line } from '@shopify/react-native-skia';

import { SKIA_COLORS } from '../../../theme/skiaColors';

/** İnce ızgara aralığı (tasarım satır 97: `background-size … 20px 20px`). */
const MINOR_STEP = 20;
/** Kalın ızgara aralığı (tasarım satır 97: `background-size 100px 100px`). */
const MAJOR_STEP = 100;

interface CanvasGridProps {
  width: number;
  height: number;
}

/**
 * Tuvalin kılavuz ızgarası (contract §7k).
 *
 * Tasarımdan birebir (`Perde Olcu Ekrani.dc.html` satır 97): zemin
 * `#F8FAFA`, üstünde iki katmanlı ızgara — ince **20px** `#EDF2F2`, kalın
 * **100px** `#E3EAEA`. Tasarım bunu dört `linear-gradient` ile çiziyor; RN'de
 * `repeating-linear-gradient` yok, çizgiler Skia'ya bırakıldı.
 *
 * **Izgara zoom'lanmaz, görüntü alanına sabittir.** Tasarımda da öyle: ızgara
 * kabın `background-image`'ı, içeriğin bir parçası değil. Kaydırınca kâğıt
 * gibi kaymaz, arkalık gibi durur. Zoom'lansaydı sonsuz tuval matematiği
 * gerekirdi (kaydırma sınırları, kenarda biten çizgiler) ve Faz 0'ın işi
 * değil.
 *
 * Ölçüsü `onLayout`tan gelir — sabit piksel yazılmaz (contract §3).
 */
export function CanvasGrid({ width, height }: CanvasGridProps) {
  if (width <= 0 || height <= 0) return null;

  const verticals: number[] = [];
  for (let x = 0; x <= width; x += MINOR_STEP) verticals.push(x);

  const horizontals: number[] = [];
  for (let y = 0; y <= height; y += MINOR_STEP) horizontals.push(y);

  return (
    <Canvas style={{ position: 'absolute', left: 0, top: 0, width, height }} pointerEvents="none">
      {verticals.map((x) => (
        <Line
          key={`v${x}`}
          p1={{ x, y: 0 }}
          p2={{ x, y: height }}
          color={x % MAJOR_STEP === 0 ? SKIA_COLORS.gridMajor : SKIA_COLORS.gridMinor}
          strokeWidth={1}
        />
      ))}
      {horizontals.map((y) => (
        <Line
          key={`h${y}`}
          p1={{ x: 0, y }}
          p2={{ x: width, y }}
          color={y % MAJOR_STEP === 0 ? SKIA_COLORS.gridMajor : SKIA_COLORS.gridMinor}
          strokeWidth={1}
        />
      ))}
    </Canvas>
  );
}
