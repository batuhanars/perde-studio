import { Canvas, Line } from '@shopify/react-native-skia';
import { useRef, useState } from 'react';
import { type LayoutChangeEvent, Pressable, View } from 'react-native';

import type { Rect } from '../../../components/shared/keypadPosition';
import { AppText } from '../../../components/ui/AppText';
import { formatMeasurement, segmentLabel, segmentLetter, totalWidth } from '@shared/domain/measurement';
import type { CurtainSide, NoteTarget, Window } from '@shared/domain/types';
import { useCatalogStore } from '../../../store/catalogStore';
import { SELECTION_INSET_RATIO, TOUCH } from '../../../theme/layout';
import {
  EDGE_STUB_HEIGHT,
  HEIGHT_COLUMN_WIDTH,
  LETTER_ROW_HEIGHT,
  NUMBER_ROW_HEIGHT,
  OUTLINE_STROKE,
  segmentDrawWeights,
  segmentDrawWidths,
  SLOT_DP,
  windowFrameHeight,
  windowWidthUnits,
} from '@shared/drawing/windowWidth';
import { SKIA_COLORS } from '../../../theme/skiaColors';
import { HeightColumn } from './HeightColumn';
import { MeasurementChip } from './MeasurementChip';
import { WindowOutline } from './WindowOutline';
import { NoteMarker } from './NoteMarker';
import { NOTE_MARKER_HIT_DP } from '@shared/drawing/noteMarkerGeometry';
import { productNoteMarkerCenter, segmentNoteMarkerCenter } from '@shared/drawing/noteMarkerGeometry';
import { chainObstacles } from '@shared/drawing/labelPlacement';
import { layerCanvasNames, layerCanvasShortName } from '@shared/drawing/layerNames';
import { layersAtPoint } from '../../../drawing/productLayerHit';
import { labelRegionPlacement } from '@shared/drawing/layerDetails';
import { productCanvasLabel,productCanvasMeasure, productLayerPlacements } from '@shared/drawing/productLayerGeometry';
import { ProductLayerLabels } from './ProductLayerLabels';
import { ProductLayerShapes } from './ProductLayerShapes';
import { WallFills } from './WallFills';

/**
 * Tuvalde düzenlenebilir bir ölçü alanı (F0-3, F0-4): bir parçanın genişliği
 * ya da pencerenin sol/sağ yüksekliği. Ürün ölçüleri tuvalde değil sağ panelde
 * girilir (Ölçü Modeli v2 §3g-2/1).
 */
export type FieldTarget = { kind: 'width'; segmentId: string } | { kind: 'height'; side: CurtainSide };

interface WindowFrameProps {
  win: Window;
  /**
   * TABAN kutunun genişliği — `CanvasContent` `LAYOUT.windowBox` ile
   * hesaplayıp geçirir. Pencerenin gerçek genişliği bunun `windowWidthUnits`
   * katıdır (parça sayısıyla büyür, §3e-2); yükseklik ve seçim payı taban
   * kutudan hesaplanır, genişlikle büyümez.
   */
  boxWidth: number;
  /** Bu pencere sağ panelde gösterilmek üzere seçili mi (G5a, contract §7g). */
  selected: boolean;
  /** Kutunun boş alanına (çerçeve, boşluk) dokununca — pencereyi seçer. */
  onSelectWindow: () => void;
  /** Not işaretine dokununca (§3h) — `NoteSheet`i açar. */
  onOpenNote: (target: NoteTarget) => void;
  /** Tuş takımıyla şu an düzenlenen alan; başka pencerede ya da hiç yoksa `null`. */
  editingField: FieldTarget | null;
  /**
   * Bir ölçü kutusuna dokununca çağrılır — `rect` kutunun `measureInWindow`
   * ile ölçülen ekran dikdörtgeni (G4, contract §7f: tuş takımının konumu bu
   * ölçümden hesaplanır, elle eşleştirilmez).
   */
  onSelectField: (target: FieldTarget, rect: Rect) => void;
  /**
   * Gövdeye dokununca (ölçü kutuları ve not işaretleri dışında) çağrılır — dokunulan
   * noktadaki perde idleri üstten alta (Teslim J7); hiç perde yoksa boş dizi. Çağıran
   * pencereyi de seçer.
   */
  onPressLayers: (layerIds: string[]) => void;
}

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
 * `WindowOutline` (pencere hattı ve üst kenar parçaları), `WallFills` (duvar
 * parçalarının dolgusu, Ölçü Modeli v2 §3e), `ProductLayerShapes` +
 * `ProductLayerLabels` (G6), `MeasurementChip` (dolu/boş ölçü kutusu),
 * `HeightColumn` (F0-4, sol ve sağ).
 *
 * Çizim hep düz dikdörtgen: sol ve sağ yükseklik farklı olsa da eğik
 * çizilmez (§3d — birkaç santim fark ölçekte görünmez, eğim yanlış bir
 * kesinlik izlenimi verir).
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
  onOpenNote,
  editingField,
  onSelectField,
  onPressLayers,
}: WindowFrameProps) {
  const [canvasSize, setCanvasSize] = useState({ width: 0, height: 0 });
  // Jaluzi kurdele aralığı (Teslim Revize AI): Ayarlar'dan, yalnız çizimi etkiler.
  const ribbonSpacingCm = useCatalogStore((state) => state.settings.ribbonSpacingCm);
  // Her çip için ayrı bir native ref lazım (measureInWindow çipin KENDİ
  // ekran konumunu verir) — dinamik listede tekli useRef yetmez, id'ye göre
  // haritalanan bir ref deposu kullanılıyor.
  const chipRefs = useRef<Record<string, View | null>>({});

  function handleChipPress(segmentId: string) {
    const node = chipRefs.current[segmentId];
    node?.measureInWindow((x, y, width, height) => {
      onSelectField({ kind: 'width', segmentId }, { x, y, width, height });
    });
  }

  function handleCanvasLayout(event: LayoutChangeEvent) {
    const { width, height } = event.nativeEvent.layout;
    setCanvasSize({ width, height });
  }

  const weights = segmentDrawWeights(win.widthSegments);
  const total = totalWidth(win.widthSegments);

  // Kutu genişliği = sol sütun + çizim + sağ sütun, parça sayısıyla büyür
  // (§3e-2). Sütunlar oranla bölünmüyor: içlerinde 44dp'lik dokunma hedefi
  // var (bkz. HEIGHT_COLUMN_WIDTH).
  const frameWidth = boxWidth * windowWidthUnits(win, boxWidth);
  const frameHeight = windowFrameHeight(win, boxWidth);
  const drawWidth = Math.max(frameWidth - 2 * HEIGHT_COLUMN_WIDTH, 0);

  // Her parçanın piksel aralığı (sol kenar + genişlik) — Canvas'ın
  // `onLayout`'tan ölçülen gerçek genişliğine göre (contract: "Skia Canvas
  // ölçüsünü onLayout'tan al; sabit piksel yazma"). Hem üst kenar
  // parçalarının hem dokunma hedeflerinin konumu buradan türetilir.
  const segmentRanges: Array<{ left: number; width: number }> = [];
  let cumulativeLeft = 0;
  for (const width of segmentDrawWidths(weights, canvasSize.width, SLOT_DP)) {
    segmentRanges.push({ left: cumulativeLeft, width });
    cumulativeLeft += width;
  }

  // Hat kalınlığının yarısı kadar içeri alınır ki 2px'lik çizgi kutunun
  // dışına taşmasın (Skia çizgiyi merkezine göre kalınlaştırır).
  const stubTop = LETTER_ROW_HEIGHT + NUMBER_ROW_HEIGHT + OUTLINE_STROKE / 2;
  const bodyTop = LETTER_ROW_HEIGHT + NUMBER_ROW_HEIGHT + EDGE_STUB_HEIGHT;
  const bodyBottom = Math.max(canvasSize.height - OUTLINE_STROKE / 2, bodyTop);
  const bodyHeight = bodyBottom - bodyTop;
  const bodyLeft = OUTLINE_STROKE / 2;
  const bodyRight = Math.max(canvasSize.width - OUTLINE_STROKE / 2, bodyLeft);

  // Parça sınırları: ilk değer gövdenin sol kenarı, son değer sağ kenarı,
  // aradakiler parça geçişleri. `WindowOutline` ⊓ parçalarını bundan üretiyor
  // — boşluk payını yalnız İÇ sınırlara uyguluyor, dış kenarlar gövdeye
  // yapışıyor. Parçasız pencerede liste boş kalır ve üst kenar hiç çizilmez.
  const segmentBoundaries =
    segmentRanges.length === 0
      ? []
      : [bodyLeft, ...segmentRanges.slice(1).map((range) => range.left), bodyRight];

  // Ürün katmanlarının yerleşimi (G6) — şekil ve etiket aynı çıktıyı kullanır,
  // geometri iki yerde hesaplanmaz. Konumu `null` olan katman listeye girmez
  // (contract §7i: parçası silinmiş, nereye çizileceği bilinmiyor).
  const body = { left: bodyLeft, top: bodyTop, right: bodyRight, bottom: bodyBottom };
  const layerPlacements = productLayerPlacements(win.productLayers, win.widthSegments, segmentRanges, body, total, {
    leftHeight: win.leftHeight,
    rightHeight: win.rightHeight,
  }, ribbonSpacingCm);
  // Tuvalde KISA tip adı (Tül, Fon, Stor ...): tül ve güneşlikte panelle AYNI numaralı etiket.
  // Ad kuralı `drawing/layerNames.ts`te, PDF çizimiyle ortak.
  const baseNames = layerCanvasNames(win.productLayers);
  const layerNames = new Map(win.productLayers.map((layer, index) => [layer.id, baseNames[index]] as const));
  // Siparişe dahil olmayan ürünün tuval etiketinin yanında yazı (B-g; soluk çizim Tur C'de). Rustik tuvalde yazısızdır.
  const canvasNames = new Map(
    win.productLayers.map((layer) => [layer.id, `${layerNames.get(layer.id) ?? ''}${layer.included ? '' : ' · Dahil değil'}`] as const)
  );
  // Etiket = ad + katmanın KENDİ ölçüsü (Küçük Tur T1); sığmazsa ölçü düşer.
  // Çizim, sığma ve not işareti bu tek metni kullanır (`CanvasLabel.text`).
  // Lazerli dikey storda etiket bölgesi lazer şeridinin üstüyle sınırlı (Revize AF/1).
  const labelPlacements = layerPlacements.map(labelRegionPlacement);
  const layerLabels = new Map(
    labelPlacements.map((placement) => {
      const layer = win.productLayers.find((candidate) => candidate.id === placement.id);
      const measure = layer === undefined ? null : productCanvasMeasure(layer, win);
      // Çiftli plisede dar kutuda "Plise Üst" yerine "Üst" (Revize V4).
      const short = layer === undefined ? null : layerCanvasShortName(layer);
      const shortName = short === null || layer === undefined ? undefined : `${short}${layer.included ? '' : ' · Dahil değil'}`;
      return [placement.id, productCanvasLabel(placement, canvasNames.get(placement.id) ?? '', measure, { shortName })] as const;
    })
  );

  const chains = chainObstacles(layerPlacements, body);

  // Seçim çerçevesinin dp payı — oran × kutunun GERÇEK genişliği (`boxWidth`,
  // ölçekli, sabit değil), Kural 7'ye uygun.
  const selectionInset = {
    left: boxWidth * SELECTION_INSET_RATIO.left,
    right: boxWidth * SELECTION_INSET_RATIO.right,
    top: boxWidth * SELECTION_INSET_RATIO.top,
    bottom: boxWidth * SELECTION_INSET_RATIO.bottom,
  };

  return (
    <Pressable onPress={onSelectWindow} style={{ width: frameWidth, height: frameHeight }}>
      {/* Toplam genişlik — F0-3: otomatik, parantez içinde, kağıttaki
          konumda (çizimin üstünde, ortalanmış). `totalWidth()` kullanılıyor,
          elle toplama yazılmıyor. Parçalardan biri boşsa toplam `?`
          (mevcut davranış, değiştirilmedi — contract §8 açık sorusu). */}
      <View style={{ width: drawWidth, marginLeft: HEIGHT_COLUMN_WIDTH }}>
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
        {/* Sol yükseklik sütunu — gövdenin solunda, gövdeyle aynı hizada (F0-4). */}
        <View style={{ paddingTop: bodyTop }}>
          <HeightColumn
            side="left"
            value={win.leftHeight}
            bodyHeight={bodyHeight}
            editing={editingField?.kind === 'height' && editingField.side === 'left'}
            onSelect={(rect) => onSelectField({ kind: 'height', side: 'left' }, rect)}
          />
        </View>

        <View style={{ width: drawWidth }} onLayout={handleCanvasLayout}>
          <Canvas style={{ flex: 1 }}>
            {/* Duvar dolgusu en altta: ürünler ve hat üstüne çizilir. */}
            <WallFills segments={win.widthSegments} segmentBoundaries={segmentBoundaries} body={body} />

            {/* Ürün katmanları en altta — pencere hattı üstlerine çizilsin ki
                çerçeve her durumda okunur kalsın (G6, contract §7i). */}
            <ProductLayerShapes placements={layerPlacements} body={body} />

            <WindowOutline body={body} segmentBoundaries={segmentBoundaries} stubTop={stubTop} />
          </Canvas>

          {/* RN katmanı — sayı, `?`, dokunma hedefi. `box-none`: boş alan
              dokunuşu geçirir, yalnız Pressable'lar yakalar. */}
          <View pointerEvents="box-none" style={{ position: 'absolute', inset: 0 }}>
            {/* Gövde dokunuşu (Teslim J7): ölçü kutularının ve not işaretlerinin ALTINDA (onlar sonra
                çizilir, kendi dokunuşunu alır). Pressable gövdeyle aynı dikdörtgen; `locationX/Y` kendi
                köşesine göredir, çizim alanı koordinatına (placement'larla aynı köken) gövde köşesi eklenir. */}
            <Pressable
              onPress={(event) =>
                onPressLayers(
                  layersAtPoint(layerPlacements, {
                    x: event.nativeEvent.locationX + body.left,
                    y: event.nativeEvent.locationY + body.top,
                  })
                )
              }
              accessibilityLabel="Pencere gövdesi"
              style={{ position: 'absolute', left: body.left, top: body.top, width: bodyRight - bodyLeft, height: bodyHeight }}
            />

            <ProductLayerLabels placements={labelPlacements}labels={layerLabels} body={body} />

            {win.widthSegments.map((segment, index) => {
              const range = segmentRanges[index];
              // Dokunma hedefi en az 44dp (F0-10) — parça görsel olarak daha
              // darsa Pressable'ı hedefin ortasına göre genişletiyoruz; komşu
              // parçalarla dokunma alanı çakışabilir (çok sayıda dar parça
              // olduğunda), kabul edilebilir bir ödünleşim.
              const pressableWidth = Math.max(range.width, TOUCH.rowMin);
              const pressableLeft = range.left + range.width / 2 - pressableWidth / 2;
              return (
                <View key={segment.id} pointerEvents="box-none">
                {/* D / C harfi (§3g-2/3): çipin hemen üstünde, ortalı. */}
                <View
                  pointerEvents="none"
                  style={{
                    position: 'absolute',
                    left: pressableLeft,
                    top: 0,
                    width: pressableWidth,
                    height: LETTER_ROW_HEIGHT,
                    alignItems: 'center',
                  }}
                >
                  <AppText variant="label" className="text-[12px] font-sans-bold tracking-[0.1em] text-text-secondary">
                    {segmentLetter(segment)}
                  </AppText>
                </View>
                <Pressable
                  ref={(node) => {
                    chipRefs.current[segment.id] = node;
                  }}
                  onPress={() => handleChipPress(segment.id)}
                  accessibilityLabel={`${segmentLabel(segment)}, genişlik`}
                  style={{
                    position: 'absolute',
                    left: pressableLeft,
                    top: LETTER_ROW_HEIGHT + 4,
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
                    selected={editingField?.kind === 'width' && editingField.segmentId === segment.id}
                  />
                </Pressable>
                </View>
              );
            })}

            {/* Not işaretleri EN ÜSTTE, çiplerden de sonra (§3h). Parça: genişlik
                çipinin hemen sağında; ürün: şeklin içinde, etiket ve rustikle
                çakışmayacak yerde. */}
            {win.widthSegments.map((segment, index) => {
              if (segment.note === null) return null;
              const range = segmentRanges[index];
              const center = segmentNoteMarkerCenter(
                { cx: range.left + range.width / 2, cy: LETTER_ROW_HEIGHT + 4 + (NUMBER_ROW_HEIGHT - 8) / 2 },
                formatMeasurement(segment.width)
              );
              return (
                <NoteMarker
                  key={`note-${segment.id}`}
                  cx={center.cx}
                  cy={center.cy}
                  accessibilityLabel={`${segmentLabel(segment)}, notu aç`}
                  onPress={() => onOpenNote({ kind: 'segment', segmentId: segment.id })}
                />
              );
            })}
            {labelPlacements.map((placement) => {
              const layer = win.productLayers.find((candidate) => candidate.id === placement.id);
              if (layer === undefined || layer.note === null) return null;
              const canvasLabel = layerLabels.get(placement.id);
              const center = productNoteMarkerCenter(placement, canvasLabel?.text ?? '', { chains, body }, canvasLabel?.stacked === true ? 2 : 1, canvasLabel?.vertical === true);
              return (
                <NoteMarker
                  key={`note-${placement.id}`}
                  cx={center.cx}
                  cy={center.cy}
                  accessibilityLabel={`${layerNames.get(placement.id) ?? ''}, notu aç`}
                  onPress={() => onOpenNote({ kind: 'product', layerId: placement.id })}
                />
              );
            })}
          </View>
        </View>

        {/* Sağ yükseklik sütunu — gövdenin sağında, gövdeyle aynı hizada (F0-4). */}
        <View style={{ paddingTop: bodyTop }}>
          <HeightColumn
            side="right"
            value={win.rightHeight}
            bodyHeight={bodyHeight}
            editing={editingField?.kind === 'height' && editingField.side === 'right'}
            onSelect={(rect) => onSelectField({ kind: 'height', side: 'right' }, rect)}
          />
        </View>
      </View>

      {/* Pencere notu: çerçevenin sağ üst köşesinde, çizilen pencere hattının
          DIŞINDA (§3h) — sağdaki yükseklik sütununun üstündeki boş köşe.
          Çerçeve sınırının içinde: Android sınır dışı dokunuşu iletmez. */}
      {win.note !== null && (
        <NoteMarker
          cx={frameWidth - NOTE_MARKER_HIT_DP / 2 - 2}
          cy={NOTE_MARKER_HIT_DP / 2 + 2}
          accessibilityLabel="Pencere, notu aç"
          onPress={() => onOpenNote({ kind: 'window' })}
        />
      )}

      {selected && (
        // Seçim göstergesi tasarımdan (satır 234): 2px solid primary çerçeve,
        // köşe 8, %5 opaklıkta primary zemin, kutu kenarından asimetrik pay ile
        // taşar (`SELECTION_INSET_RATIO`, contract §7l-3) — bizim kutumuz
        // iki yükseklik sütununu da zaten içerdiği için (`windowBox` G5b'de
        // 320→390 oldu) çerçeve onları da kapsıyor, ayrı bir sütun payı gerekmiyor.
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
            borderColor: '#16304E',
            borderRadius: 8,
            backgroundColor: 'rgba(22, 48, 78, 0.05)',
          }}
        />
      )}
    </Pressable>
  );
}
