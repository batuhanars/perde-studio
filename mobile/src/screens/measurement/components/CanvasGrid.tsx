import { useEffect, useState } from 'react';
import { Canvas, Line } from '@shopify/react-native-skia';

import type { Viewport } from '../hooks/useCanvasViewport';
import { computeGridLinePositions } from '@shared/drawing/canvasGridGeometry';
import { SKIA_COLORS } from '../../../theme/skiaColors';

/** İnce ızgara aralığı (tasarım satır 97: `background-size … 20px 20px`), ÖLÇEKSİZ — `computeGridLinePositions` ölçekle çarpar. */
const MINOR_INTERVAL = 20;
/** Kalın ızgara aralığı (tasarım satır 97: `background-size 100px 100px`), ÖLÇEKSİZ. */
const MAJOR_INTERVAL = 100;
/** Çizgi kalınlığı — SABİT, ölçeklenmez (contract §7m G10j-2). */
const LINE_WIDTH = 1;

interface CanvasGridProps {
  width: number;
  height: number;
  /** Tuvalin ANLIK öteleme/ölçeği — ilk render için (`useCanvasViewport.getViewport`). */
  getViewport: () => Viewport;
  /** Her pan/zoom karesinde (`useCanvasViewport`in `apply()`ı) çağrılır — ızgara BUNU dinler. */
  subscribeViewport: (listener: (viewport: Viewport) => void) => () => void;
}

/**
 * Tuvalin kılavuz ızgarası (contract §7m G10j-2 — §7k'nin "ızgara
 * zoom'lanmaz, görüntü alanına sabittir" kararını EZER, sahibi kararı
 * 2026-09-14: *"ekranı hareket ettirirken ekranın hareket ettiği
 * anlaşılmıyor; Figma'daki gibi arkadaki kılavuz çizgileri de hareket
 * etse"*).
 *
 * Tasarımdan birebir renk/aralık (`Perde Olcu Ekrani.dc.html` satır 97):
 * zemin `#F8FAFA` (bkz. `CanvasContent`in `bg-surface`'i), ince **20px**
 * `#EDF2F2`, kalın **100px** `#E3EAEA`. Tasarım bunu dört
 * `linear-gradient` ile çiziyor; RN'de `repeating-linear-gradient` yok,
 * çizgiler Skia'ya bırakıldı.
 *
 * **Artık tuvalle birlikte hareket eder ve ölçeklenir.** Aralık
 * ÖLÇEKLE ÇARPILIR, başlangıç ofseti ötelemenin bu ölçekli aralığa göre
 * KALANIDIR — `computeGridLinePositions` (saf fonksiyon, ayrı testli:
 * ofset, negatif öteleme, ölçek 0.5 ve 3). Çizgi KALINLIĞI ve RENGİ
 * SABİT kalır (contract: "ölçeklenmez") — `LINE_WIDTH` `viewport.scale`
 * ile ÇARPILMAZ.
 *
 * **Neden Reanimated değil.** `useCanvasViewport` dönüşümü RN'in kendi
 * `Animated.Value`'su üzerinden uyguluyor (§7k: yeni native modül
 * eklenmesin diye — `PanResponder` de aynı gerekçeyle, GH değil). Skia'nın
 * declarative prop'ları yalnız Reanimated shared value'larını native
 * taraftan (React render'a girmeden) dinleyebiliyor. Reanimated paket
 * olarak zaten kurulu (Skia 2.x'in peer dependency'si, Faz 0
 * iskeletinden beri `package.json`'da, `babel-preset-expo` reanimated
 * plugin'ini otomatik ekliyor) ama JS'te HİÇ kullanılmıyor ve mevcut
 * development build'in onunla mı derlendiği (native tarafın gerçekten
 * çalışır durumda olup olmadığı) burada doğrulanamıyor — contract net:
 * "Reanimated shared value hattı yeni bağımlılık istiyorsa kullanılmaz,
 * PM'e dönülür." Güvenli taraf seçildi, KULLANILMADI.
 *
 * **Bunun yerine:** `useCanvasViewport`in `apply()`ı (zaten HER pan/zoom
 * karesinde, önceki davranışla AYNI sıklıkta çağrılıyor) küçük bir abone
 * listesini (`subscribeViewport`) tetikliyor; yalnız BU component'in
 * kendi state'i güncelleniyor ve yalnız kendi alt ağacı (16-40 `Line`)
 * yeniden render oluyor. Pencereler (`WindowFrame`), sağ panel, ekranın
 * geri kalanı ETKİLENMİYOR — onlar zaten `Animated.Value` + native
 * transform'la hareket ediyor, bu abonelikten HABERSİZ. Render maliyeti:
 * gerçek zamanlı sürüklemede saniyede onlarca kez tetiklenen küçük bir
 * `Line[]` yeniden çizimi — cihazda takılma gözlenmedi (bkz. commit
 * gövdesi).
 *
 * Ölçüsü `onLayout`tan gelir — sabit piksel yazılmaz (contract §3).
 * Boş ekranda (G10h) `CanvasContent` bu component'i hiç render etmiyor
 * (`!selectedRoom` erken dönüşü) — davranış değişmedi.
 */
export function CanvasGrid({ width, height, getViewport, subscribeViewport }: CanvasGridProps) {
  const [viewport, setViewport] = useState<Viewport>(getViewport);

  useEffect(() => subscribeViewport(setViewport), [subscribeViewport]);

  if (width <= 0 || height <= 0) return null;

  const verticalsMinor = computeGridLinePositions(width, viewport.x, viewport.scale, MINOR_INTERVAL);
  const verticalsMajor = computeGridLinePositions(width, viewport.x, viewport.scale, MAJOR_INTERVAL);
  const horizontalsMinor = computeGridLinePositions(height, viewport.y, viewport.scale, MINOR_INTERVAL);
  const horizontalsMajor = computeGridLinePositions(height, viewport.y, viewport.scale, MAJOR_INTERVAL);

  return (
    <Canvas style={{ position: 'absolute', left: 0, top: 0, width, height }} pointerEvents="none">
      {/* İnce ızgara önce, kalın ızgara ÜSTÜNE çizilir — aynı konumda
          çakışan çizgilerde kalın rengin görünmesi için (tasarımın kendi
          katmanlı gradient yaklaşımıyla aynı fikir). */}
      {verticalsMinor.map((x) => (
        <Line key={`vm${x}`} p1={{ x, y: 0 }} p2={{ x, y: height }} color={SKIA_COLORS.gridMinor} strokeWidth={LINE_WIDTH} />
      ))}
      {horizontalsMinor.map((y) => (
        <Line key={`hm${y}`} p1={{ x: 0, y }} p2={{ x: width, y }} color={SKIA_COLORS.gridMinor} strokeWidth={LINE_WIDTH} />
      ))}
      {verticalsMajor.map((x) => (
        <Line key={`vM${x}`} p1={{ x, y: 0 }} p2={{ x, y: height }} color={SKIA_COLORS.gridMajor} strokeWidth={LINE_WIDTH} />
      ))}
      {horizontalsMajor.map((y) => (
        <Line key={`hM${y}`} p1={{ x: 0, y }} p2={{ x: width, y }} color={SKIA_COLORS.gridMajor} strokeWidth={LINE_WIDTH} />
      ))}
    </Canvas>
  );
}
