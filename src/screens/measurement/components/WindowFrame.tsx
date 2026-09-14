import { Canvas, Line } from '@shopify/react-native-skia';
import { useRef, useState } from 'react';
import { type LayoutChangeEvent, Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { formatMeasurement, segmentDisplayWeights, totalWidth } from '../../../domain/measurement';
import type { Window } from '../../../domain/types';
import { TOUCH, WINDOW_BOX_ASPECT_RATIO } from '../../../theme/layout';
import { SKIA_COLORS } from '../../../theme/skiaColors';
import { HEIGHT_COLUMN_WIDTH, HeightColumn } from './HeightColumn';
import type { Rect } from './keypadPosition';
import { MarkLabels } from './MarkLabels';
import { MarkShapes } from './MarkShapes';
import { MeasurementChip } from './MeasurementChip';
import { EDGE_STUB_HEIGHT, OUTLINE_STROKE, WindowOutline } from './WindowOutline';
import { productLayerPlacements } from './productLayerGeometry';
import { ProductLayerLabels } from './ProductLayerLabels';
import { ProductLayerShapes } from './ProductLayerShapes';

/** Tuvalde düzenlenebilir alanın hangi eksende olduğu (F0-3 genişlik, F0-4 yükseklik). */
export type MeasurementAxis = 'width' | 'height';

interface WindowFrameProps {
  win: Window;
  /** Kutunun hedef genişliği — `CanvasContent` `LAYOUT.windowBox` ile hesaplayıp geçirir. */
  boxWidth: number;
  /** Bu pencere sağ panelde gösterilmek üzere seçili mi (G5a, contract §7g). */
  selected: boolean;
  /** Kutunun boş alanına (çerçeve, boşluk) dokununca — pencereyi seçer. */
  onSelectWindow: () => void;
  /** Tuş takımıyla şu an düzenlenen alan; başka pencerede ya da hiç yoksa `null`. */
  editingField: { segmentId: string; axis: MeasurementAxis } | null;
  /**
   * Bir ölçü kutusuna dokununca çağrılır — `rect` kutunun `measureInWindow`
   * ile ölçülen ekran dikdörtgeni (G4, contract §7f: tuş takımının konumu bu
   * ölçümden hesaplanır, elle eşleştirilmez).
   */
  onSelectField: (segmentId: string, axis: MeasurementAxis, rect: Rect) => void;
}

/**
 * Sayı satırına ayrılan üst şerit yüksekliği (dp). Contract bunu vermiyor —
 * yalnız çip'in kendi dokunma hedefinin en az 44dp olmasını şart koşuyor
 * (F0-10); bu değer DEV kararı, o hedefe yer açacak kadar (44 + boşluk).
 */
const NUMBER_ROW_HEIGHT = 56;

/**
 * Seçim çerçevesinin kutu kenarlarından taşma payı — tasarımdan (`Perde Olcu
 * Ekrani.dc.html` satır 234: `left:-20px;top:-40px;right:-20px;bottom:-30px`,
 * 400px genişlikli referans kutuda). Pay ASİMETRİK, tek bir `SELECTION_INSET`
 * sabiti yanlış olurdu (contract §7l-3). Kural 7 (piksel sabitli yerleşim
 * yok): oran olarak tutulur, aşağıda `boxWidth` ile çarpılır.
 */
const SELECTION_INSET_RATIO = {
  left: 20 / 400,
  right: 20 / 400,
  top: 40 / 400,
  bottom: 30 / 400,
} as const;

/**
 * Tek pencerenin ölçekli çizimi (F0-4, F0-5, F0-6, F0-10 — contract §7e).
 *
 * Katman ayrımı (contract §1 kilitli karar): **Skia yalnız şekil çizer**,
 * sayılar/`?`/dokunma hedefleri `<Canvas>`'ın üstünde `pointerEvents="box-none"`
 * bir `View` içinde mutlak konumlu `Pressable`'larla çizilir. Skia `Text` ile
 * sayı çizip hit-test'i elle yazmak contract'ta yasak; tuş takımının konumu
 * (G4) bu ölçülen koordinatlardan geliyor.
 *
 * **Çizim anatomisi (G5b'de tasarıma göre düzeltildi, contract §7e):**
 * Bu dosya **compose eder**; çizen taraflar kendi dosyalarında:
 * `WindowOutline` (pencere hattı ve üst kenar parçaları), `ProductLayerShapes`
 * + `ProductLayerLabels` (G6), `MarkShapes` + `MarkLabels` (G7),
 * `MeasurementChip` (dolu/boş ölçü kutusu), `HeightColumn` (F0-4).
 *
 * Şablona özel geometri (kademeli basamak, köşe L şekli) hâlâ YOK — hepsi düz
 * dikdörtgen (contract §7e "G3'te OLMAYACAK"; G5b de bunu açmıyor).
 *
 * Pencere seçimi (G5a, contract §7g): kutunun boş alanına ya da bir ölçü
 * kutusuna dokunmak pencereyi seçer. Seçim göstergesi tasarımdan: `2px solid
 * primary` çerçeve, köşe 8, %5 opaklıkta `primary` zemin, kutunun kenarından
 * asimetrik pay ile taşar (`SELECTION_INSET_RATIO`) — **köşe tutamakları
 * çizilmedi** (Faz 0'da yeniden ölçekleme isteri yok; çizilirse dokununca bir
 * şey olmayan yanıltıcı bir kontrol olurdu).
 */
export function WindowFrame({
  win,
  boxWidth,
  selected,
  onSelectWindow,
  editingField,
  onSelectField,
}: WindowFrameProps) {
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  // Her çip için ayrı bir native ref lazım (measureInWindow çipin KENDİ
  // ekran konumunu verir) — dinamik listede tekli useRef yetmez, id'ye göre
  // haritalanan bir ref deposu kullanılıyor.
  const chipRefs = useRef<Record<string, View | null>>({});

  function handleChipPress(segmentId: string) {
    const node = chipRefs.current[segmentId];
    node?.measureInWindow((x, y, width, height) => {
      onSelectField(segmentId, 'width', { x, y, width, height });
    });
  }

  function handleCanvasLayout(event: LayoutChangeEvent) {
    const { width, height } = event.nativeEvent.layout;
    setCanvasSize({ width, height });
  }

  const weights = segmentDisplayWeights(win.widthSegments);
  const totalWeight = weights.reduce((sum, weight) => sum + weight, 0) || 1;
  const total = totalWidth(win.widthSegments);

  // Kutu genişliği = çizim + sabit dp yükseklik sütunu. Sütun oranla
  // bölünmüyor: içinde 44dp'lik dokunma hedefi var (bkz. HEIGHT_COLUMN_WIDTH).
  const drawWidth = Math.max(boxWidth - HEIGHT_COLUMN_WIDTH, 0);

  // Her parçanın piksel aralığı (sol kenar + genişlik) — Canvas'ın
  // `onLayout`'tan ölçülen gerçek genişliğine göre (contract: "Skia Canvas
  // ölçüsünü onLayout'tan al; sabit piksel yazma"). Hem üst kenar
  // parçalarının hem dokunma hedeflerinin konumu buradan türetilir.
  const segmentRanges: Array<{ left: number; width: number }> = [];
  let cumulativeWeight = 0;
  for (const weight of weights) {
    const left = (cumulativeWeight / totalWeight) * canvasSize.width;
    const width = (weight / totalWeight) * canvasSize.width;
    segmentRanges.push({ left, width });
    cumulativeWeight += weight;
  }

  // Hat kalınlığının yarısı kadar içeri alınır ki 2px'lik çizgi kutunun
  // dışına taşmasın (Skia çizgiyi merkezine göre kalınlaştırır).
  const stubTop = NUMBER_ROW_HEIGHT + OUTLINE_STROKE / 2;
  const bodyTop = NUMBER_ROW_HEIGHT + EDGE_STUB_HEIGHT;
  const bodyBottom = Math.max(canvasSize.height - OUTLINE_STROKE / 2, bodyTop);
  const bodyHeight = bodyBottom - bodyTop;
  const bodyLeft = OUTLINE_STROKE / 2;
  const bodyRight = Math.max(canvasSize.width - OUTLINE_STROKE / 2, bodyLeft);

  // Parça sınırları: ilk değer gövdenin sol kenarı, son değer sağ kenarı,
  // aradakiler parça geçişleri. `WindowOutline` ⊓ parçalarını bundan üretiyor
  // — boşluk payını yalnız İÇ sınırlara uyguluyor, dış kenarlar gövdeye
  // yapışıyor. Parçasız pencerede (blank şablonu) liste boş kalır ve üst
  // kenar hiç çizilmez.
  const segmentBoundaries =
    segmentRanges.length === 0
      ? []
      : [bodyLeft, ...segmentRanges.slice(1).map((range) => range.left), bodyRight];

  // Ürün katmanlarının yerleşimi (G6) — şekil ve etiket aynı çıktıyı kullanır,
  // geometri iki yerde hesaplanmaz. Konumu `null` olan katman listeye girmez
  // (contract §7i: parçası silinmiş, nereye çizileceği bilinmiyor).
  const body = { left: bodyLeft, top: bodyTop, right: bodyRight, bottom: bodyBottom };
  const layerPlacements = productLayerPlacements(win.productLayers, win.widthSegments, segmentRanges, body);

  // Seçim çerçevesinin dp payı — oran × kutunun GERÇEK genişliği (`boxWidth`,
  // ölçekli, sabit değil), Kural 7'ye uygun.
  const selectionInset = {
    left: boxWidth * SELECTION_INSET_RATIO.left,
    right: boxWidth * SELECTION_INSET_RATIO.right,
    top: boxWidth * SELECTION_INSET_RATIO.top,
    bottom: boxWidth * SELECTION_INSET_RATIO.bottom,
  };

  return (
    <Pressable onPress={onSelectWindow} style={{ width: boxWidth, aspectRatio: WINDOW_BOX_ASPECT_RATIO }}>
      {/* Toplam genişlik — F0-3: otomatik, parantez içinde, kağıttaki
          konumda (çizimin üstünde, ortalanmış). `totalWidth()` kullanılıyor,
          elle toplama yazılmıyor. Parçalardan biri boşsa toplam `?`
          (mevcut davranış, değiştirilmedi — contract §8 açık sorusu). */}
      <View style={{ width: drawWidth }}>
        <AppText
          variant="measurement"
          className={
            total === null
              ? 'text-center font-num-bold text-[25px] text-eksik-text'
              : 'text-center font-num-bold text-[25px] text-primary'
          }
        >
          ({formatMeasurement(total)})
        </AppText>
      </View>

      <View className="flex-1 flex-row">
        <View style={{ width: drawWidth }} onLayout={handleCanvasLayout}>
          <Canvas style={{ flex: 1 }}>
            {/* Ürün katmanları en altta — pencere hattı üstlerine çizilsin ki
                çerçeve her durumda okunur kalsın (G6, contract §7i). */}
            <ProductLayerShapes placements={layerPlacements} />

            {/* İşaretler ürün katmanının üstünde: kalorifer payı ve çentik
                alt kenarın şeklini değiştiriyor, perdenin altında kalırsa
                görünmez olurlar (G7, contract §7j). */}
            <MarkShapes marks={win.marks} body={body} />

            <WindowOutline body={body} segmentBoundaries={segmentBoundaries} stubTop={stubTop} />
          </Canvas>

          {/* RN katmanı — sayı, `?`, dokunma hedefi. `box-none`: boş alan
              dokunuşu geçirir, yalnız Pressable'lar yakalar. */}
          <View pointerEvents="box-none" style={{ position: 'absolute', inset: 0 }}>
            <ProductLayerLabels placements={layerPlacements} />
            <MarkLabels marks={win.marks} body={body} />

            {win.widthSegments.map((segment, index) => {
              const range = segmentRanges[index];
              // Dokunma hedefi en az 44dp (F0-10) — parça görsel olarak daha
              // darsa Pressable'ı hedefin ortasına göre genişletiyoruz; komşu
              // parçalarla dokunma alanı çakışabilir (çok sayıda dar parça
              // olduğunda), kabul edilebilir bir ödünleşim.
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
                  <MeasurementChip
                    value={segment.width}
                    accent="bottom"
                    numberSize="lg"
                    selected={editingField?.axis === 'width' && editingField.segmentId === segment.id}
                  />
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Yükseklik sütunu — gövdenin sağında, gövdeyle aynı hizada (F0-4). */}
        <View style={{ paddingTop: bodyTop }}>
          <HeightColumn
            heightPoints={win.heightPoints}
            bodyHeight={bodyHeight}
            editingSegmentId={editingField?.axis === 'height' ? editingField.segmentId : null}
            onSelectHeight={(segmentId, rect) => onSelectField(segmentId, 'height', rect)}
          />
        </View>
      </View>

      {selected && (
        // Seçim göstergesi tasarımdan (satır 234): 2px solid primary çerçeve,
        // köşe 8, %5 opaklıkta primary zemin, kutu kenarından asimetrik pay ile
        // taşar (`SELECTION_INSET_RATIO`, contract §7l-3) — bizim kutumuz
        // sağdaki yükseklik sütununu zaten içerdiği için (`windowBox` G5b'de
        // 320→390 oldu) çerçeve onu da kapsıyor, ayrı bir sütun payı gerekmiyor.
        // NativeWind'in opaklık-değiştiricisi (`bg-primary/5`) tuş takımının
        // arka perdesinde cihazda render olmadığı görüldüğü için (G4b) burada
        // da düz `rgba(...)` inline style kullanıldı.
        <View
          pointerEvents="none"
          style={{
            position: 'absolute',
            top: -selectionInset.top,
            left: -selectionInset.left,
            right: -selectionInset.right,
            bottom: -selectionInset.bottom,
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
