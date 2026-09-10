import { Canvas, Line, Rect as SkiaRect } from '@shopify/react-native-skia';
import { useRef, useState } from 'react';
import { type LayoutChangeEvent, Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { segmentDisplayWeights, totalWidth } from '../../../domain/measurement';
import type { Window } from '../../../domain/types';
import { TOUCH, WINDOW_BOX_ASPECT_RATIO } from '../../../theme/layout';
import { SKIA_COLORS } from '../../../theme/skiaColors';
import type { Rect } from './keypadPosition';

interface WindowFrameProps {
  win: Window;
  /** Kutunun hedef genişliği — `CanvasContent` `LAYOUT.windowBox` ile hesaplayıp geçirir. */
  boxWidth: number;
  /** Bu pencere sağ panelde gösterilmek üzere seçili mi (G5a, contract §7g). */
  selected: boolean;
  /** Kutunun boş alanına (çerçeve, boşluk) dokununca — pencereyi seçer. */
  onSelectWindow: () => void;
  selectedSegmentId: string | null;
  /**
   * Bir parça çipine dokununca çağrılır — `rect` çipin `measureInWindow` ile
   * ölçülen ekran dikdörtgeni (G4, contract §7f: tuş takımının konumu bu
   * ölçümden hesaplanır, elle eşleştirilmez).
   */
  onSelectSegment: (segmentId: string, rect: Rect) => void;
}

/**
 * Sayı satırına ayrılan üst şerit yüksekliği (dp). Contract bunu vermiyor —
 * yalnız çip'in kendi dokunma hedefinin en az 44dp olmasını şart koşuyor
 * (F0-10); bu değer DEV kararı, o hedefe yer açacak kadar (44 + boşluk).
 */
const NUMBER_ROW_HEIGHT = 56;

/**
 * Tek pencerenin ölçekli çizimi (F0-5, F0-6, F0-10 — contract §7e).
 *
 * Katman ayrımı (contract §1 kilitli karar, §7e'de tekrarlandı): **Skia
 * yalnız şekil çizer** (çerçeve + parçalar arası dikey ayırıcı). Sayılar,
 * `?` ve dokunma hedefleri `<Canvas>`'ın üstünde `pointerEvents="box-none"`
 * bir `View` içinde MUTLAK KONUMLU `Pressable`'larla çizilir — Skia `Text`
 * ile sayı çizip hit-test'i elle yazmak contract'ta yasak. Bu ayrım G4'te
 * tuş takımının konumunu aynı ölçülen koordinatlardan hesaplamasını
 * sağlayacak; şimdiden bu şekilde kuruluyor.
 *
 * Şablona özel geometri (kademeli basamak, köşe L şekli) bu turda YOK —
 * hepsi düz dikdörtgen + dikey ayırıcı (contract §7e "G3'te OLMAYACAK").
 * Yükseklik verisi henüz üretilmediği için (G5) kutunun kendi en-boy oranı
 * tasarımın görsel oranından geliyor (`WINDOW_BOX_ASPECT_RATIO`), gerçek
 * bir ölçüden değil.
 *
 * Bir çipe dokunmak hem görsel olarak seçer hem `onSelectSegment` ile
 * çipin ölçülen ekran konumunu (`measureInWindow`) yukarı iletir —
 * `CanvasContent` bunu tuş takımını (G4) o konumdan açmak için kullanır.
 * `selectedSegmentId` geçici UI durumu, `CanvasContent`'te tutulur, domain'e
 * yazılmaz.
 *
 * Pencere seçimi (G5a, contract §7g): kutunun boş alanına dokunmak
 * (`onSelectWindow`) ya da bir parça çipine dokunmak (segment seçimiyle
 * birlikte `CanvasContent` pencereyi de seçer) pencereyi sağ panelde
 * gösterilecek şekilde seçer. Seçim göstergesi tasarımdan: `2px solid
 * primary` çerçeve, köşe 8, %5 opaklıkta `primary` zemin — **köşe
 * tutamakları çizilmedi** (contract: Faz 0'da yeniden ölçekleme isteri
 * yok, çizilirse dokununca bir şey olmayan yanıltıcı bir kontrol olurdu).
 */
export function WindowFrame({ win, boxWidth, selected, onSelectWindow, selectedSegmentId, onSelectSegment }: WindowFrameProps) {
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  // Her çip için ayrı bir native ref lazım (measureInWindow çipin KENDİ
  // ekran konumunu verir) — dinamik listede tekli useRef yetmez, id'ye göre
  // haritalanan bir ref deposu kullanılıyor.
  const chipRefs = useRef<Record<string, View | null>>({});

  function handleChipPress(segmentId: string) {
    const node = chipRefs.current[segmentId];
    node?.measureInWindow((x, y, width, height) => {
      onSelectSegment(segmentId, { x, y, width, height });
    });
  }

  const weights = segmentDisplayWeights(win.widthSegments);
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0) || 1;
  const total = totalWidth(win.widthSegments);

  function handleCanvasLayout(event: LayoutChangeEvent) {
    const { width, height } = event.nativeEvent.layout;
    setCanvasSize({ width, height });
  }

  // Her parçanın piksel aralığı (sol kenar + genişlik) — Canvas'ın
  // `onLayout`'tan ölçülen gerçek genişliğine göre (contract: "Skia Canvas
  // ölçüsünü onLayout'tan al; sabit piksel yazma"). Hem ayırıcı çizgilerin
  // hem dokunma hedeflerinin konumu buradan türetilir — tek hesap, iki yerde
  // kullanılır.
  const segmentRanges: Array<{ left: number; width: number }> = [];
  let cumulativeWeight = 0;
  for (const weight of weights) {
    const left = (cumulativeWeight / totalWeight) * canvasSize.width;
    const width = (weight / totalWeight) * canvasSize.width;
    segmentRanges.push({ left, width });
    cumulativeWeight += weight;
  }
  const separatorPositions = segmentRanges.slice(1).map((range) => range.left);

  const frameTop = NUMBER_ROW_HEIGHT;
  const frameHeight = Math.max(canvasSize.height - NUMBER_ROW_HEIGHT, 0);

  return (
    <Pressable onPress={onSelectWindow} style={{ width: boxWidth, aspectRatio: WINDOW_BOX_ASPECT_RATIO }}>
      {/* Toplam genişlik — F0-3: otomatik, parantez içinde. totalWidth()
          kullanılıyor, elle toplama yazılmıyor. Parçalardan biri boşsa
          toplam `?` (mevcut davranış, değiştirilmedi — contract §8 açık
          sorusu). */}
      <AppText variant="measurement" className={total === null ? 'text-center text-eksik-text' : 'text-center text-primary'}>
        ({total ?? '?'})
      </AppText>

      <View className="flex-1" onLayout={handleCanvasLayout}>
        <Canvas style={{ flex: 1 }}>
          <SkiaRect
            x={1}
            y={frameTop}
            width={Math.max(canvasSize.width - 2, 0)}
            height={frameHeight}
            color={SKIA_COLORS.frame}
            style="stroke"
            strokeWidth={2}
          />
          {separatorPositions.map((x, index) => (
            <Line
              key={index}
              p1={{ x, y: frameTop }}
              p2={{ x, y: canvasSize.height }}
              color={SKIA_COLORS.frame}
              strokeWidth={1.5}
            />
          ))}
        </Canvas>

        {/* RN katmanı — sayı, `?`, dokunma hedefi. `box-none`: boş alan
            dokunuşu geçirir, yalnız Pressable'lar yakalar. */}
        <View pointerEvents="box-none" style={{ position: 'absolute', inset: 0 }}>
          {win.widthSegments.map((segment, index) => {
            const range = segmentRanges[index];
            const selected = segment.id === selectedSegmentId;
            const empty = segment.width === null;
            // Dokunma hedefi en az 44dp (F0-10) — parça görsel olarak
            // dardan daha darsa Pressable'ı hedefin ortasına göre genişletip
            // hedefi büyütüyoruz; komşu parçalarla dokunma alanı çakışabilir
            // (çok sayıda dar parça olduğunda), bu kabul edilebilir bir
            // ödünleşim (bkz. TOUCH.rowMin kullanan diğer yerler).
            const pressableWidth = Math.max(range.width, TOUCH.rowMin);
            const pressableLeft = range.left + range.width / 2 - pressableWidth / 2;
            return (
              <Pressable
                key={segment.id}
                ref={(node) => {
                  chipRefs.current[segment.id] = node;
                }}
                onPress={() => handleChipPress(segment.id)}
                style={{
                  position: 'absolute',
                  left: pressableLeft,
                  top: 4,
                  width: pressableWidth,
                  height: NUMBER_ROW_HEIGHT - 8,
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <View
                  className={
                    selected
                      ? 'rounded-lg border-2 border-primary p-0.5'
                      : 'rounded-lg border-2 border-transparent p-0.5'
                  }
                >
                  <View
                    className={
                      empty
                        ? 'items-center justify-center rounded-md border border-eksik-border bg-eksik-bg px-2'
                        : 'items-center justify-center rounded-md border border-line bg-surface px-2'
                    }
                    style={{ minWidth: TOUCH.rowMin, minHeight: TOUCH.rowMin }}
                  >
                    <AppText variant="measurement" className={empty ? 'text-eksik-text' : undefined}>
                      {segment.width ?? '?'}
                    </AppText>
                  </View>
                </View>
              </Pressable>
            );
          })}
        </View>
      </View>

      {selected && (
        // Seçim göstergesi tasarımdan: 2px solid primary çerçeve, köşe 8,
        // %5 opaklıkta primary zemin. NativeWind'in opaklık-değiştiricisi
        // (`bg-primary/5`) tuş takımının arka perdesinde cihazda render
        // olmadığı görüldüğü için (G4b) burada da aynı güvenli yola
        // (düz `rgba(...)` inline style) gidildi.
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            borderWidth: 2,
            borderColor: '#0E7C73',
            borderRadius: 8,
            backgroundColor: 'rgba(14, 124, 115, 0.05)',
          }}
        />
      )}
    </Pressable>
  );
}
