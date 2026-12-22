import { formatMeasurement } from '../domain/measurement';
import { drawnChainSide, effectiveFonHeight, effectiveFonWidth, effectiveTulHeight, effectiveWidth, isMechanicalLayer } from '../domain/product';
import type { ProductOptions } from '../domain/productOptions';
import { isMechanicalType, isPairFollowerPart, type PairPart } from '../domain/productTypes';
import type { CurtainSide, MechanicalLayer, Measurement, ProductLayer, WidthSegment, Window } from '../domain/types';
import {
  assignSlices,
  bodyHeightFactor,
  layerPane,
  mechanicalEndRatio,
  mechanicalRowBand,
  mechanicalRows,
} from './mechanicalRows';
import { OUTLINE_STROKE } from './windowWidth';

/** Rustik noktasının yarıçapı = çerçeve hattı kalınlığı × 3 (Ölçü Modeli v2 §3g). */
export const RUSTIK_RADIUS_DP = OUTLINE_STROKE * 3;
/** Rustik çubuğunun kalınlığı (Teslim AZ): `RUSTIK_RADIUS_DP` × 1,2. */
export const RUSTIK_ROD_WIDTH_DP = RUSTIK_RADIUS_DP * 1.2;
/** Rustik uç başlığının yarıçapı (Teslim AZ): `RUSTIK_RADIUS_DP` × 1,5; `rustikCenters`/`rustikLine` buna göre çalışır. */
export const RUSTIK_KNOB_RADIUS_DP = RUSTIK_RADIUS_DP * 1.5;
/** Başlığın iç halkası, başlık yarıçapının oranı (Teslim AZ). */
export const RUSTIK_KNOB_INNER_RATIO = 0.4;

/** Pencere gövdesinin piksel dikdörtgeni (tuval koordinatlarında). */
export interface BodyRect {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** Bir genişlik parçasının tuvaldeki yatay aralığı. */
export interface SegmentRange {
  left: number;
  width: number;
}

/** Bir katmanın çizim biçimi: gövde boyunca dikey panel (tül, fon; rustik yalnız köşe noktaları) ya da ortada kutu (mekanikler). */
export type LayerShape = 'panel' | 'box';

/**
 * Etiketi tam genişlikli etiket sütununa giren tipler (tül, güneşlik, duvar kağıdı): bütün gövdeyi
 * kaplayan paneller (tül kanatlı olabilir). Etiket yerleşimi, zincirden kaçınma ve not işareti buna bakar.
 */
export function isFullWidthPanelType(type: LayerPlacement['type']): boolean {
  return type === 'tul' || type === 'guneslik' || type === 'duvar_kagidi';
}

export interface LayerPlacement {
  id: string;
  type: ProductLayer['type'];
  shape: LayerShape;
  /** Yalnız fonda: hangi kenara yaslı. */
  side?: CurtainSide;
  /**
   * Etiketin üst kenarının y'si (§3g-3): şeklin üst kenarının hemen altı;
   * tülde mekanik kutuların bittiği hizanın altındaki boş şeridin ortası
   * (mekanik kutunun üstüne binmesin, §3g-3 düzeltmesi).
   */
  labelTop: number;
  /**
   * Tam genişlikli panellerde (tül, güneşlik) etiket sütunundaki satır sırası
   * (0 = ilk satır); diğer şekillerde yok. Not işareti ilk satırda etiketin
   * üstünde, sonraki satırlarda etiketin yanında (tek satır sağ, çift satır sol) durur (Fiyat contract §10 S2).
   */
  labelLine?: number;
  /**
   * Yalnız tül kanatlarında (C4-b, pencerede ≥ 2 tül): kaçıncı kanat ve toplam.
   * Kanat gövdeyi `count` eşit dilime böler; etiket kendi diliminde.
   */
  wing?: { index: number; count: number };
  /** Etiket sütunu şeride sığmadı (C4-d): ölçü düşer, yalnız ad yazılır. */
  labelNameOnly?: boolean;
  /** Etiket sütununda bu satıra yer yok (C4-d): etiket gösterilmez. */
  labelHidden?: boolean;
  /**
   * Yalnız panellerde (tül, güneşlik, duvar kağıdı, fon): etiketin üst kenarından aşağıda kullanılabilir dikey
   * yer (dp). İki satırlı etiket (ad + altında ölçü) en az `2 × LABEL_HEIGHT_DP` ister (Revize T4).
   */
  labelRoom?: number;
  /**
   * Yalnız box şekilli mekanikte (Teslim AZ3): atanmış Rustik bandı kutunun üstüne biniyorsa etiketin kutunun tepesinden
   * ne kadar aşağı ineceği (dp). Kutu çizimi değişmez; `labelRegionPlacement` etiket bölgesini bununla küçültür.
   */
  labelDrop?: number;
  /**
   * Panel etiketinin yatay alanı (§3i-E3/3): tülde panelin kendisi, fonda
   * etiketin bulunduğu hizadaki genişlik (fon aşağı incelir). Etiketin
   * ortalandığı ve `labelFits`in sınadığı aralık budur. Mekanikte `x`/`width`.
   */
  labelX: number;
  labelWidth: number;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Siparişe dahil mi (`false` = soluk + kesikli çizilir, C-e). */
  included: boolean;
  /** Yalnız mekanikte: zincir yönü (`null`/yok = zincir çizilmez, C-d). */
  chainSide?: CurtainSide | null;
  /**
   * Yalnız rustikte (Teslim H7): hangi kata çizildiği (0 = pencere gövdesinin üst kenarı, her kat
   * `RUSTIK_ROW_GAP_DIAMETERS` nokta çapı aşağıda) ve iki nokta arasına çizgi çekilip çekilmediği.
   * `x`/`width` atandığı perdelerin çizilen alanlarının birleşimidir; ataması boşsa gövdenin tamamı,
   * kat 0, çizgisiz (eski köşe noktaları).
   */
  rustikRow?: number;
  rustikLined?: boolean;
  /** Yalnız rustikte (Teslim AZ): tuval etiketindeki uzunluk metni (`formatMeasurement`, boşsa `?`). */
  rustikLength?: string;
  /**
   * Katmanın seçenekleri (Teslim Revize M1): detay çizimleri (`layerDetailOps`) okur. Seçeneği olmayan
   * tipte (rustik, duvar kağıdı) yok. PDF çizim modeli (`SketchLayer`) de taşır.
   */
  options?: ProductOptions | null;
  /** Yalnız jaluzide: katmanın kendi genişliği (cm); jaluzi kurdele çizgi sayısı buradan türer (Teslim Revize AG). `null` = boş. */
  widthCm?: number | null;
  /** Yalnız jaluzide: perdecinin kurdele aralığı ayarı (cm, Teslim Revize AI); `null` = girilmedi, 2 kurdele çizilir. */
  ribbonSpacingCm?: number | null;
  /** Yalnız mekanikte: bitişik bölme çifti içindeki yer (L3); tül storda bölme deseni, pliseda süs kuralı buna bakar. */
  pairPart?: PairPart | null;
}

/** Katmanın seçenekleri placement'a taşınır (yalnız seçenekli tipte alan vardır). */
function optionsOf(layer: ProductLayer): { options: ProductOptions } | Record<string, never> {
  return 'options' in layer && layer.options !== undefined && layer.options !== null ? { options: layer.options } : {};
}


/**
 * Fon sabit model (Revize AP): fon panelinin genişliği ölçüden bağımsız, gövde genişliğinin %25'i; girilen
 * fon ölçüsü yalnız etikette yazar, çizimi büyütüp küçültmez (aynı sayı her pencerede aynı görünür).
 */
export const FON_WIDTH_RATIO = 0.25;
/** Aynı yerdeki (aynı taraf, aynı duvar) fonlarda k. fon içe doğru `k × bu` dp kaydırılır (Teslim Revize M6/5). */
export const FON_STACK_OFFSET_DP = 10;

/**
 * Toplama (bağ) hizası: fon yüksekliğinin bu oranında (Revize AA). Bağlı fonda iç kenarın en dar noktası ve
 * toplama elipsi bu hizadadır; `layerDetails` aynı sabiti okur.
 */
export const GATHER_HEIGHT_RATIO = 0.62;
/** Bağlı fonda bağ hizasındaki genişliğin fon üst genişliğine oranı (Revize AA, PM değeri: kâğıttaki bağlı fon). */
export const FON_TIED_WAIST_RATIO = 0.34;
/** Bağlı fonda alt kenardaki genişliğin fon üst genişliğine oranı (Revize AA, PM değeri: bağdan sonra genişler). */
export const FON_TIED_BOTTOM_RATIO = 0.72;
/** Üst iç eğrinin kontrol noktası, üst iç köşenin dikey altında: fon yüksekliğinin bu oranında (kenar önce dik iner). */
export const FON_TIED_UPPER_CONTROL_RATIO = 0.35;
/** Alt iç eğrinin kontrol noktası, bağ noktasının dikey altında: fon yüksekliğinin bu oranında. */
export const FON_TIED_LOWER_CONTROL_RATIO = 0.8;
/** Toplamalı tülde bağ hizasındaki genişlik, tül paneli genişliğinin oranı (Revize AC, PM değeri: örnek çizim). */
export const TUL_TIED_WAIST_RATIO = 0.3;
/** Toplamalı tülde alt kenardaki genişlik, tül paneli genişliğinin oranı (Revize AC). */
export const TUL_TIED_BOTTOM_RATIO = 0.42;

export interface Point {
  x: number;
  y: number;
}

/** İkinci derece Bézier parçası. */
export interface QuadPiece {
  from: Point;
  control: Point;
  to: Point;
}

/**
 * Fon panelinin yolu (Revize AA): üst kenar tam panel genişliği, DIŞ kenar (pencere kenarı tarafı) düz iner.
 * İÇ kenar `inner` quadratic parça listesidir (üstten alta): toplama kapalıyken tek parça, düz iner (alt genişlik =
 * üst genişlik); toplama açıkken iki parça, üstten bağa daralır, bağdan alta genişler. Sağ fon sol fonun aynasıdır.
 * Fonun bütün tüketicileri (çizim, süs, kıvrım, etiket, dokunma) iç kenarı yalnız bu listeden okur.
 *
 * Yol: `topOuter -> topInner -> inner[...] -> bottomOuter -> kapat`.
 */
export interface FonOutline {
  topOuter: Point;
  topInner: Point;
  bottomInner: Point;
  bottomOuter: Point;
  inner: QuadPiece[];
}

/** Bağlı şeklin ölçüleri (dp): bağ hizasındaki ve alttaki iç kenar uzaklığı, dış kenardan. `null` = düz iniş. */
export interface TiedSize {
  waist: number;
  bottom: number;
}

/**
 * Fon ve toplamalı tülün ortak yol kurucusu (Revize AC): `rect` içinde dış kenar `side` tarafında düz iner; iç kenar
 * `tied` yoksa düz, varsa üstten bağa daralıp bağdan alta genişleyen iki parçadır. Sağ taraf sol tarafın aynasıdır.
 */
export function tiedOutline(
  rect: { x: number; y: number; width: number; height: number },
  side: CurtainSide,
  tied: TiedSize | null
): FonOutline {
  const { x, y, width, height } = rect;
  // Sol için hesapla, sağda x'i dikdörtgenin ortasına göre aynala.
  const mirror = (px: number, py: number): Point => ({ x: side === 'right' ? 2 * x + width - px : px, y: py });
  const topInner = mirror(x + width, y);
  const bottomInner = mirror(tied ? x + tied.bottom : x + width, y + height);
  let inner: QuadPiece[];
  if (tied) {
    const waist = mirror(x + tied.waist, y + height * GATHER_HEIGHT_RATIO);
    inner = [
      { from: topInner, control: mirror(x + width, y + height * FON_TIED_UPPER_CONTROL_RATIO), to: waist },
      { from: waist, control: mirror(x + tied.waist, y + height * FON_TIED_LOWER_CONTROL_RATIO), to: bottomInner },
    ];
  } else {
    // Düz iniş: kontrol noktası uç noktaların ortasında (doğru parçası).
    inner = [{ from: topInner, control: mirror(x + width, y + height / 2), to: bottomInner }];
  }
  return { topOuter: mirror(x, y), topInner, bottomInner, bottomOuter: mirror(x, y + height), inner };
}

export function fonOutline(placement: {
  x: number;
  y: number;
  width: number;
  height: number;
  side?: CurtainSide;
  options?: ProductOptions | null;
}): FonOutline {
  const tied = (placement.options as { gather?: boolean } | null | undefined)?.gather === true;
  return tiedOutline(
    placement,
    placement.side === 'right' ? 'right' : 'left',
    tied ? { waist: placement.width * FON_TIED_WAIST_RATIO, bottom: placement.width * FON_TIED_BOTTOM_RATIO } : null
  );
}

/**
 * Toplamalı tülün parça yolları (Revize AC): `left` tek parça (panelin tamamı, dış kenar solda), `right` onun aynası,
 * `both` iki parça (sol yarı + sağ yarının aynası, üstte ortada birleşir). Bağ ve alt genişlik panel genişliğinin
 * oranıdır, her parçada aynı. Toplama yoksa boş dizi. `placement` kanatlıysa kendi dilimidir.
 */
export function tulGatherOutlines(placement: {
  x: number;
  y: number;
  width: number;
  height: number;
  options?: ProductOptions | null;
}): FonOutline[] {
  const gather = (placement.options as { gather?: unknown } | null | undefined)?.gather;
  if (gather !== 'left' && gather !== 'right' && gather !== 'both') return [];
  const { x, y, width, height } = placement;
  const tied: TiedSize = { waist: width * TUL_TIED_WAIST_RATIO, bottom: width * TUL_TIED_BOTTOM_RATIO };
  if (gather === 'left') return [tiedOutline(placement, 'left', tied)];
  if (gather === 'right') return [tiedOutline(placement, 'right', tied)];
  const half = width / 2;
  return [tiedOutline({ x, y, width: half, height }, 'left', tied), tiedOutline({ x: x + half, y, width: half, height }, 'right', tied)];
}

/** Rustik etiketi ad kısmı (Teslim AZ): büyük harf, Türkçe İ. */
export const RUSTIK_LABEL_NAME = 'RUSTİK';

/**
 * Rustik katları arasındaki mesafe (Teslim AZ): başlık çapı + etiket yüksekliği + etiket payı; alt katın başlığı
 * üst katın etiketine binmez. `radius` başlık yarıçapıdır.
 */
export function rustikRowPitch(radius: number): number {
  return 2 * radius + LABEL_HEIGHT_DP + LABEL_TOP_OFFSET;
}

/** Rustik tuval etiketi: metin ve dikdörtgeni (dp). */
export interface RustikLabel {
  text: string;
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/**
 * Atanmış rustiğin etiketi (Teslim AZ): çubuğun hemen altında, sola hizalı (AZ2), "RUSTİK <cm>"; çubuğa sığmıyorsa yalnız "RUSTİK",
 * o da sığmıyorsa `null`. Atanmamış (çizgisiz) rustikte `null`. `radius` başlık yarıçapı; uzunluk çubuk boyu
 * (merkezler arası) ile sınanır (`labelFits`).
 */
export function rustikLabel(
  placement: { x: number; y: number; width: number; rustikRow?: number; rustikLined?: boolean; rustikLength?: string },
  radius: number,
  nameOnly = false
): RustikLabel | null {
  const rod = rustikLine(placement, radius);
  if (rod === null) return null;
  const space = rod.p2.x - rod.p1.x;
  const full = nameOnly ? RUSTIK_LABEL_NAME : `${RUSTIK_LABEL_NAME} ${placement.rustikLength ?? '?'}`;
  const text = labelFits(full, space) ? full : labelFits(RUSTIK_LABEL_NAME, space) ? RUSTIK_LABEL_NAME : null;
  if (text === null) return null;
  const length = labelLength(text);
  // Sola hizalı (Teslim AZ2): sol kenar sol başlığın sol kenarı; ortalı etiket üstteki mekanik etiketine biniyordu.
  const left = rod.p1.x - radius;
  const top = rod.p1.y + radius;
  return { text, left, top, right: left + length, bottom: top + LABEL_HEIGHT_DP };
}

/**
 * Rustik noktalarının merkezleri (§3g-2/5, Teslim Revize B-d): pencere
 * gövdesinin üst kenarının iki ucunda (rustik ürününün yerleşimi), köşeden
 * yatayda ve dikeyde YARIÇAP kadar içeride — nokta tam görünür, çizim
 * alanının kenarında yarım kesilmez.
 */
export function rustikCenters(
  placement: { x: number; y: number; width: number; rustikRow?: number },
  radius: number
): [Point, Point] {
  const y = placement.y + radius + (placement.rustikRow ?? 0) * rustikRowPitch(radius);
  return [
    { x: placement.x + radius, y },
    { x: placement.x + placement.width - radius, y },
  ];
}

/**
 * Rustiğin iki noktası arasındaki yatay çizgi (H7); ataması boş rustikte (`rustikLined` yok) `null`.
 * Uçlar nokta merkezleridir.
 */
export function rustikLine(
  placement: { x: number; y: number; width: number; rustikRow?: number; rustikLined?: boolean },
  radius: number
): { p1: Point; p2: Point } | null {
  if (placement.rustikLined !== true) return null;
  const [p1, p2] = rustikCenters(placement, radius);
  return { p1, p2 };
}

/** İkinci derece Bézier'in `t`deki noktası. */
export function quadPoint(p0: Point, p1: Point, p2: Point, t: number): Point {
  const u = 1 - t;
  return {
    x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x,
    y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y,
  };
}

/**
 * Fonun `y` hizasındaki yatay aralığı (§3i-E3/3), fon yolunun kendi geometrisinden: dış kenar dik iner, iç kenar
 * `outline.inner` parçalarından `y`yi içeren parça. Her parça `y`de tekdüzedir (kontrol noktaları uçların dikey
 * aralığında), iç kenarın `y`deki x'i ikili aramayla bulunur. `y` panelin dışındaysa en yakın uca kıstırılır.
 */
export function fonSpanAtY(outline: FonOutline, y: number): { left: number; width: number } {
  const { inner, topOuter } = outline;
  const clamped = Math.min(Math.max(y, inner[0].from.y), inner[inner.length - 1].to.y);
  const piece = inner.find((candidate) => clamped <= candidate.to.y) ?? inner[inner.length - 1];
  let lo = 0;
  let hi = 1;
  for (let step = 0; step < 40; step += 1) {
    const mid = (lo + hi) / 2;
    if (quadPoint(piece.from, piece.control, piece.to, mid).y < clamped) lo = mid;
    else hi = mid;
  }
  const innerX = quadPoint(piece.from, piece.control, piece.to, (lo + hi) / 2).x;
  return { left: Math.min(topOuter.x, innerX), width: Math.abs(innerX - topOuter.x) };
}

/**
 * Fonun SOL ya da SAĞ (ekrandaki) kenarı (Teslim Revize M5): kenar boyunca nokta ve her noktada panele göre
 * DIŞA bakan birim normal. Bir kenar düz iner (pencere kenarı tarafı), öteki iç kenardır (`outline.inner`);
 * hangisinin düz olduğu `outline`dan türer. İç kenarda her parça `steps` aralığa bölünür; parça sınırındaki
 * (bağ) nokta bir kez gelir, normali iki parçanın normallerinin ortalamasıdır. Süslerin (saçak, bulyon, bordür) tek geometrisi.
 */
export interface FonEdge {
  points: Point[];
  normals: Point[];
}

export function fonEdge(outline: FonOutline, side: CurtainSide, steps = 24): FonEdge {
  const outward = side === 'left' ? -1 : 1;
  const outerIsLeft = outline.topOuter.x < outline.topInner.x;
  const count = Math.max(Math.floor(steps), 1);
  const points: Point[] = [];
  const normals: Point[] = [];
  if ((side === 'left') === outerIsLeft) {
    for (let i = 0; i <= count; i += 1) {
      const t = i / count;
      points.push({ x: outline.topOuter.x, y: outline.topOuter.y + (outline.bottomOuter.y - outline.topOuter.y) * t });
      normals.push({ x: outward, y: 0 });
    }
    return { points, normals };
  }
  // Teğetin dikmesi; yatay bileşeni `outward` yönünde olacak şekilde seçilir (kenar aşağı doğru iner, ty > 0).
  const normalAt = (piece: QuadPiece, t: number): Point => {
    const tx = 2 * (1 - t) * (piece.control.x - piece.from.x) + 2 * t * (piece.to.x - piece.control.x);
    const ty = 2 * (1 - t) * (piece.control.y - piece.from.y) + 2 * t * (piece.to.y - piece.control.y);
    const length = Math.hypot(tx, ty);
    return length === 0 ? { x: outward, y: 0 } : { x: (outward * ty) / length, y: (-outward * tx) / length || 0 };
  };
  const pieces = outline.inner;
  pieces.forEach((piece, pieceIndex) => {
    for (let i = pieceIndex === 0 ? 0 : 1; i <= count; i += 1) {
      const t = i / count;
      points.push(quadPoint(piece.from, piece.control, piece.to, t));
      let normal = normalAt(piece, t);
      if ((i === 0 && pieceIndex > 0) || (i === count && pieceIndex < pieces.length - 1)) {
        // Parça sınırı: iki komşu parçanın normali ortalanır.
        const other = i === 0 ? normalAt(pieces[pieceIndex - 1], 1) : normalAt(pieces[pieceIndex + 1], 0);
        const sum = { x: normal.x + other.x, y: normal.y + other.y };
        const length = Math.hypot(sum.x, sum.y);
        if (length > 0) normal = { x: sum.x / length, y: sum.y / length };
      }
      normals.push(normal);
    }
  });
  return { points, normals };
}

/**
 * Fon etiketinin yatay alanı (§3i-E3/3): etiket `labelTop`tan `LABEL_HEIGHT_DP` aşağı iner. Etiketin kapladığı
 * dikey aralıkta fonun en dar hizası esas alınır (düz fonda alt kenar; bağlı fonda bağ bu aralıktaysa bağ), hem
 * ortalama hem sığma o genişlikle yapılır; etiketin hiçbir satırı fonun dışına taşmaz. `options` toplamayı verir.
 */
export function fonLabelSpan(
  placement: { x: number; y: number; width: number; height: number; side?: CurtainSide; options?: ProductOptions | null },
  labelTop: number
): { left: number; width: number } {
  const outline = fonOutline(placement);
  const labelBottom = labelTop + LABEL_HEIGHT_DP;
  const ys = [labelTop, labelBottom, ...outline.inner.slice(1).map((piece) => piece.from.y).filter((y) => y > labelTop && y < labelBottom)];
  return ys.map((y) => fonSpanAtY(outline, y)).reduce((narrowest, span) => (span.width < narrowest.width ? span : narrowest));
}

/** Şekil etiketindeki bir harfin tahmini genişliği: 12dp büyük harf + harf aralığı ≈ 7,75dp ("JALUZİ" ölçümü), yukarı yuvarlak. */
const LABEL_CHAR_WIDTH_DP = 8;
/** Etiketin iki yanında bırakılan toplam boşluk (`px-0.5` × 2). */
const LABEL_PADDING_DP = 4;

/** Etiketin şeklin üst kenarından uzaklığı (dp) — fon ve mekanikte. */
export const LABEL_TOP_OFFSET = 6;
/** Etiket satırının yüksekliği (12dp küçük etiket yazısı). */
export const LABEL_HEIGHT_DP = 16;

/**
 * `H0` (§3g-5/4): satır sayısı 0 ya da 1 iken gövde yüksekliği. Çizilen gövde
 * `H0 × bodyHeightFactor(rowCount)` olduğundan ölçülmüş gövdeden geri çıkarılır;
 * tüm satır oranları buna uygulanır.
 */
function baseHeight(body: BodyRect, rowCount: number): number {
  return (body.bottom - body.top) / bodyHeightFactor(rowCount);
}

/**
 * Tül etiketinin üst kenarının y'si (§3g-3 düzeltmesi, §3g-5/4): SON mekanik
 * satırın bittiği hizanın altında kalan boş şeridin ortası, satır yüksekliği
 * kadar yukarıya hizalı. Mekanik kutunun üstüne binmez. `rowCount` 0 ya da 1
 * iken bugünkü yer (gövde üstü + %66 ile alt arası).
 */
export function tulLabelTop(body: BodyRect, rowCount = 0, mechanicalEndY?: number): number {
  const mechanicalEnd = mechanicalEndY ?? body.top + baseHeight(body, rowCount) * mechanicalEndRatio(rowCount);
  return (mechanicalEnd + body.bottom) / 2 - LABEL_HEIGHT_DP / 2;
}

/**
 * Aynı pencerede birden çok tam genişlikli katman (tül + güneşlikler) olunca
 * etiketleri tek dikey sütunda dizilir (Fiyat contract §10 S2 cevabı): satır
 * aralığı `LABEL_HEIGHT_DP × LABEL_LINE_PITCH_RATIO` (mevcut bir aralık sabiti
 * yok, %15 boşluk).
 */
export const LABEL_LINE_PITCH_RATIO = 1.15;

/**
 * Tam genişlikli etiket sütununun yerleşimi (C4-d). Sütun YALNIZ mekanik bitiş
 * hizası ile gövde altı arasındaki boş şeride girer, mekanik kutuya binmez.
 * Önce ad + ölçü, satır aralığı `LABEL_HEIGHT_DP × LABEL_LINE_PITCH_RATIO`;
 * şeride sığmıyorsa yalnız ad (`nameOnly`) ve sıkı aralık (`LABEL_HEIGHT_DP`);
 * o da sığmıyorsa sığmayan son satırlar gösterilmez (`visibleCount`). Sütun
 * şeridin ortasına ortalanır; `count` 1 iken tek etiketin bugünkü yeri (`tulLabelTop`).
 */
export interface FullWidthLabelLayout {
  tops: number[];
  nameOnly: boolean;
  visibleCount: number;
}

export function fullWidthLabelLayout(body: BodyRect, mechanicalRowCount: number, count: number, mechanicalEndY?: number): FullWidthLabelLayout {
  if (count <= 0) return { tops: [], nameOnly: false, visibleCount: 0 };
  const stripTop = mechanicalEndY ?? body.top + baseHeight(body, mechanicalRowCount) * mechanicalEndRatio(mechanicalRowCount);
  const stripHeight = Math.max(body.bottom - stripTop, 0);
  const linesFitting = (pitch: number) => (stripHeight < LABEL_HEIGHT_DP ? 0 : Math.floor((stripHeight - LABEL_HEIGHT_DP) / pitch + 1e-9) + 1);
  const loosePitch = LABEL_HEIGHT_DP * LABEL_LINE_PITCH_RATIO;
  let pitch = loosePitch;
  let nameOnly = false;
  let visibleCount = count;
  if (linesFitting(loosePitch) < count) {
    pitch = LABEL_HEIGHT_DP;
    nameOnly = true;
    visibleCount = Math.min(count, linesFitting(pitch));
  }
  const shown = Math.max(visibleCount, 1);
  const columnHeight = (shown - 1) * pitch + LABEL_HEIGHT_DP;
  const first = stripTop + (stripHeight - columnHeight) / 2;
  return { tops: Array.from({ length: count }, (_, index) => first + index * pitch), nameOnly, visibleCount };
}

/** Etiket metninin tahmini uzunluğu (dp): harf sayısı × harf genişliği + boşluk. */
export function labelLength(label: string): number {
  return label.length * LABEL_CHAR_WIDTH_DP + LABEL_PADDING_DP;
}

/** Tuval etiketinde ad ile katmanın ölçüsü arasındaki ayraç (Küçük Tur T1). */
export const CANVAS_LABEL_SEPARATOR = ' · ';

/**
 * Katmanın ölçüsü tuval için: "G × Y", boş ölçü `?` (Küçük Tur T1). İkisi de
 * `null` ise `null` (yalnız ad yazılır). Tülde geçerli ölçü yazılır (B-c):
 * genişlik `effectiveWidth`, yükseklik `effectiveTulHeight` (elle yoksa
 * pencereden). Güneşlik ve diğerlerinde katmanın kendi alanı. Rustik tuvalde
 * yazı taşımaz (yalnız köşe noktaları): `null`. Birim yok.
 */
export function productCanvasMeasure(
  layer: ProductLayer,
  win: Pick<Window, 'widthSegments' | 'leftHeight' | 'rightHeight' | 'productLayers'>
): string | null {
  if (layer.type === 'rustik') return null;
  const width = layer.type === 'tul' ? effectiveWidth(layer, win) : layer.type === 'fon' ? effectiveFonWidth(layer, win.productLayers) : layer.width;
  const height = layer.type === 'tul' ? effectiveTulHeight(layer, win) : layer.type === 'fon' ? effectiveFonHeight(layer, win.productLayers) : layer.height;
  if (width === null && height === null) return null;
  return `${formatMeasurement(width)} × ${formatMeasurement(height)}`;
}

/** Tuval etiketinin gösterilen metni: ad + (sığıyorsa) ayraç + ölçü. */
export interface CanvasLabel {
  /** Ad (büyük harfe çevrilmemiş). */
  name: string;
  /** Gösterilen ölçü kısmı; yoksa ya da sığmadığı için düştüyse `null`. */
  measure: string | null;
  /**
   * Yerleşim, sığma ve not işareti hesaplarının ortak metni: ad ya da ad + ayraç + ölçü. İki satırlı etiketde
   * (`stacked`) iki satırdan UZUN olanı (genişlik hesabı için).
   */
  text: string;
  /** İki satır: ad, altında `en × boy` (Revize T4). Tek satıra sığmayan ölçü için; yoksa tek satır. */
  stacked?: boolean;
  /** İki satırlı etikette ölçü satırının yazı boyu oranı (Revize U3, yalnız PDF); yoksa 1. */
  measureScale?: number;
  /**
   * İki satırlı etiket kutuda −90° döner (Revize AV1): ad ve ölçü iki satır, ikisi birlikte aşağıdan yukarı okunur.
   * Yön kararı BURADA verilir; çizim `labelOrientation`la yeniden hesaplamaz. Yalnız `stacked` ile birlikte.
   */
  vertical?: true;
}

/** PDF'te dar kutuda ölçü satırının küçültülmüş yazı boyu oranı (Revize U3): `100 × 200` tipik PDF kutusuna sığar, 12 dp × 0,75 × 0,55 ≈ 5 birim okunur kalır. */
export const PDF_MEASURE_SCALE = 0.75;

export interface CanvasLabelOptions {
  /**
   * Kısa ad (Revize V4): `name` kutuya/etiket alanına YATAY sığmıyorsa ad yerine bu kullanılır ve bütün kararlar
   * (tek satır, iki satır, dikey) onunla verilir. Çiftli plisede "Plise Üst" -> "Üst". Verilmezse ad değişmez.
   */
  shortName?: string;
  /** Verilirse iki satırlı etiket normal boyda sığmadığında ölçü satırı bu oranla küçültülerek denenir (PDF). Tuval vermez. */
  shrunkMeasureScale?: number;
}

/**
 * Etiket kararı, tuval ve PDF için TEK yer (Revize T4). Sırayla: (1) ad + ölçü tek satıra sığar (panelde `labelFits`,
 * kutuda yatay); (2) sığmıyorsa iki satır, ad ve altında `en × boy`, uzun satır genişliğe sığar ve iki satırlık
 * yükseklik vardır (kutuda `LABEL_TOP_OFFSET + 2 × LABEL_HEIGHT_DP`, panelde `labelRoom`); (3) kutuda tek satır
 * dikey (−90°) sığar; (3b) iki satır dikey (Revize AV1); (4) yalnız ad (Küçük Tur T1). Ölçü yalnızca kutu gerçekten küçükse düşer.
 * `text` hem çizimde hem `labelRect` / `productNoteMarkerCenter`da kullanılır — etiket uzunluğu için ikinci hesap yok.
 */
export function productCanvasLabel(placement: LayerPlacement, fullName: string, measure: string | null, options: CanvasLabelOptions = {}): CanvasLabel {
  if (placement.labelHidden) return { name: '', measure: null, text: '' };
  // Kısa ad (V4): tam ad yatay sığmıyorsa ("PLİSE ÜST" dar kutuda), kısa adla devam edilir; ölçü kuralı aynı kalır.
  const space = placement.shape === 'panel' ? placement.labelWidth : placement.width;
  const name = options.shortName !== undefined && labelLength(fullName) > space ? options.shortName : fullName;
  if (measure !== null && !placement.labelNameOnly) {
    const full = `${name}${CANVAS_LABEL_SEPARATOR}${measure}`;
    const widest = measure.length > name.length ? measure : name;
    const stacked: CanvasLabel = { name, measure, text: widest, stacked: true };
    // Ölçü satırı küçültülmüş iki satır (Revize U3): uzun satırın dp genişliği ölçü oranıyla hesaplanır.
    const shrink = options.shrunkMeasureScale;
    const shrunkWidth = shrink === undefined ? Infinity : Math.max(labelLength(name), measure.length * LABEL_CHAR_WIDTH_DP * shrink + LABEL_PADDING_DP);
    const shrunk: CanvasLabel = { name, measure, text: widest, stacked: true, measureScale: shrink };
    if (placement.shape === 'panel') {
      if (labelFits(full, placement.labelWidth)) return { name, measure, text: full };
      if ((placement.labelRoom ?? 0) >= 2 * LABEL_HEIGHT_DP && labelFits(widest, placement.labelWidth)) return stacked;
      if ((placement.labelRoom ?? 0) >= 2 * LABEL_HEIGHT_DP && shrunkWidth <= placement.labelWidth) return shrunk;
    } else {
      const orientation = labelOrientation(full, placement.width, placement.height);
      if (orientation === 'horizontal') return { name, measure, text: full };
      if (LABEL_TOP_OFFSET + 2 * LABEL_HEIGHT_DP <= placement.height && labelLength(widest) <= placement.width) return stacked;
      if (LABEL_TOP_OFFSET + 2 * LABEL_HEIGHT_DP <= placement.height && shrunkWidth <= placement.width) return shrunk;
      if (orientation === 'vertical') return { name, measure, text: full };
      // İki satır dikey (Revize AV1): tek satır dikey yüksekliğe sığmadı; iki satırın kalınlığı genişliğe, uzun satır
      // yüksekliğe sığarsa ölçü düşmez. PDF'te gerekirse küçültülmüş ölçüyle (yatay adımdaki U3 deseni).
      if (2 * LABEL_HEIGHT_DP <= placement.width) {
        if (labelLength(widest) <= placement.height) return { ...stacked, vertical: true };
        if (shrunkWidth <= placement.height) return { ...shrunk, vertical: true };
      }
    }
  }
  return { name, measure: null, text: name };
}

/**
 * Mekanik etiketinin yönü (§3g-3 düzeltmesi): kutunun GENİŞLİĞİNE yatay
 * sığıyorsa `'horizontal'`; sığmıyorsa −90° döndürülüp kutunun içinde
 * ortalanır (`'vertical'`, aşağıdan yukarı okunur) — yeter ki kutu
 * YÜKSEKLİĞİ metne yetsin; dikeyde de sığmıyorsa `'hidden'` (kesik ya da
 * taşan metin olmaz).
 */
export type LabelOrientation = 'horizontal' | 'vertical' | 'hidden';

export function labelOrientation(label: string, boxWidth: number, boxHeight: number): LabelOrientation {
  const length = labelLength(label);
  if (length <= boxWidth) return 'horizontal';
  if (length <= boxHeight && LABEL_HEIGHT_DP <= boxWidth) return 'vertical';
  return 'hidden';
}

/**
 * Şekil etiketi `space` genişliğe sığar mı (§3g-2, "şekil etiketleri"): sığmıyorsa
 * ETİKET GÖSTERİLMEZ — kesilmiş ya da komşuya taşan metin olmaz. Ölçü yazı
 * tipinden değil harf sayısından tahmin edilir (saf, test edilebilir).
 */
export function labelFits(label: string, space: number): boolean {
  return labelLength(label) <= space;
}

/**
 * Mekanik kutunun dilim içi yerleşimi (Ölçü Modeli v2 §3g-3). PM değerleri,
 * tasarımda karşılığı yok: kâğıtta mekanik (özellikle jaluzi) camın içini
 * büyük ölçüde dolduran, yukarıdan sarkan bir kutu. Tek satırda boy, katmanın
 * ölçüsünün pencere yüksekliğine oranından gelir (Teslim Z); ölçü yoksa ya da
 * ≥ 2 satırda sabit oran kalır, amaç tipi ve sırayı okutmak. Eski tasarım
 * kutu oranları (`150/320` …) cam diliminde ince ve silik kalıyordu, bu
 * yüzden mekanik yerleşimde kullanılmıyor.
 */
/** Yatay boşluk: her yanda dilim genişliğinin %6'sı (en az `MECHANICAL_MIN_SIDE_GAP_DP`). */
export const MECHANICAL_SIDE_GAP_RATIO = 0.06;
export const MECHANICAL_MIN_SIDE_GAP_DP = 4;

/**
 * Dilimdeki kutunun geometrisi: yatay boşlukla daralmış, gövdenin üstünden
 * sarkan kutu. `row` (§3g-5/4) kutunun hangi satırda olduğunu ve toplam satır
 * sayısını verir; verilmezse tek satır (bugünkü yerleşim).
 */
export function mechanicalBox(
  slice: { left: number; width: number },
  body: BodyRect,
  row: { index: number; count: number } = { index: 0, count: 1 },
  fit?: MechanicalBoxFit
): { x: number; y: number; width: number; height: number } {
  const base = baseHeight(body, row.count);
  const band = mechanicalRowBand(row.count, row.index);
  const gap = Math.max(slice.width * MECHANICAL_SIDE_GAP_RATIO, MECHANICAL_MIN_SIDE_GAP_DP);
  const y = body.top + base * band.top;
  // Orantılı boy yalnız tek satırda (Teslim Z); kullanılabilir boy kutu üstünden `bottomLimit`e kadar.
  const height = fit !== undefined && row.count <= 1 ? Math.max(fit.bottomLimit - y, 0) * fit.ratio : base * band.height;
  return {
    x: slice.left + gap,
    y,
    width: Math.max(slice.width - 2 * gap, 0),
    height,
  };
}

/** Aynı dilimi paylaşan üst ve alt cam kutuları arasındaki boşluk (Revize AB/10). */
export const MECHANICAL_PANE_GAP_DP = 4;

/** Tek satırda kutu boyunun alt sınırı: pencere yüksekliğine oranı en az bu (Teslim Z). */
export const MECHANICAL_MIN_HEIGHT_RATIO = 0.3;
/** Tek satırda kutu en çok gövde altının bu kadar dp yukarısına iner (Teslim Z); kanca çerçeveden taşmasın. */
export const MECHANICAL_BOTTOM_GAP_DP = 8;

export interface MechanicalBoxFit {
  /** Kullanılabilir boyun kesri, `[MECHANICAL_MIN_HEIGHT_RATIO, 1]`. */
  ratio: number;
  /** Kutu altının inebileceği en alt y. */
  bottomLimit: number;
}

/**
 * Tek satırlı kutunun boy oranı (Teslim Z): `katman yüksekliği / max(sol, sağ pencere yüksekliği)`,
 * `[0,3, 1]`e sıkıştırılır. Katman boyu `null`/≤ 0 ya da iki pencere yüksekliği de `null`/≤ 0 ise `null`
 * (ölçü yok: sabit `MECHANICAL_HEIGHT_RATIO` kalır). Dolu tek yükseklik yeter.
 */
export function mechanicalHeightRatio(
  layerHeight: Measurement | undefined,
  windowHeights: { leftHeight: Measurement; rightHeight: Measurement } | undefined
): number | null {
  if (layerHeight === null || layerHeight === undefined || layerHeight <= 0 || windowHeights === undefined) return null;
  const known = [windowHeights.leftHeight, windowHeights.rightHeight].filter((height): height is number => height !== null && height > 0);
  if (known.length === 0) return null;
  return Math.min(Math.max(layerHeight / Math.max(...known), MECHANICAL_MIN_HEIGHT_RATIO), 1);
}

/**
 * Mekaniklerin yerleşebileceği yatay alan (§3g): ilk `glass` parçanın
 * solundan son `glass` parçanın sağına. Hiç cam yoksa gövdenin tamamı.
 * `segmentRanges` parçaların **çizilen** aralıkları (Tur B-d: orantı +
 * en küçük genişlik), ham ağırlıklar değil — kutu çiziminin gerçeği bu.
 */
export function mechanicalExtent(
  segments: readonly WidthSegment[],
  segmentRanges: readonly SegmentRange[],
  body: BodyRect
): { left: number; right: number } {
  let left: number | null = null;
  let right: number | null = null;

  segments.forEach((segment, index) => {
    const range = segmentRanges[index];
    if (segment.kind !== 'glass' || range === undefined) return;
    if (left === null) left = range.left;
    right = range.left + range.width;
  });

  if (left === null || right === null) return { left: body.left, right: body.right };
  return { left: Math.max(left, body.left), right: Math.min(right, body.right) };
}

/**
 * Bitişik bölme çiftinin kutusu (Teslim Revize L3, N1): satır kutusunu üst ve alt yarıya böler, aralarında boşluk
 * yoktur. Çiftli plisede `upper` / `lower`, tül storda `tul` (üst yarı, tül gibi) / `stor` (alt yarı, stor gibi);
 * çiftsiz katmanda kutunun kendisi. `full` satırın tam kutusudur (`mechanicalBox`).
 */
export function pairPartBox(
  full: { x: number; y: number; width: number; height: number },
  pairPart: PairPart | null | undefined
): { x: number; y: number; width: number; height: number } {
  if (pairPart === 'upper' || pairPart === 'tul') return { ...full, height: full.height / 2 };
  if (pairPart === 'lower' || pairPart === 'stor') return { ...full, y: full.y + full.height / 2, height: full.height / 2 };
  return full;
}

/**
 * `pairPartBox`ın tersi: çiftin bir bölmesinin kutusundan satırın tam kutusu (Revize AE). Bölme yarım yükseklikteyse
 * tam kutu iki katıdır; `upper`/`tul` üstte (y aynı), `lower`/`stor` altta (y bir bölme yüksekliği yukarıda). Çiftsizde kutunun kendisi.
 */
export function pairFullBox(
  part: { x: number; y: number; width: number; height: number },
  pairPart: PairPart | null | undefined
): { x: number; y: number; width: number; height: number } {
  if (pairPart === 'upper' || pairPart === 'tul') return { ...part, height: part.height * 2 };
  if (pairPart === 'lower' || pairPart === 'stor') return { ...part, y: part.y - part.height, height: part.height * 2 };
  return part;
}

/** `count` eşit dilimin `index`inci aralığı. */
export function equalSlice(
  extent: { left: number; right: number },
  count: number,
  index: number
): { left: number; width: number } {
  const width = (extent.right - extent.left) / count;
  return { left: extent.left + width * index, width };
}

/**
 * Bir mekaniğin dilimi (§3j/5). Mekanik kendi camının çizilen aralığında
 * durur; AYNI camdaki mekanikler o camı eşit böler (eklenme sırasıyla soldan
 * sağa), başka camdakiler sayıma girmez. Cam yokken (`segmentId` `null`)
 * gövdedeki `mechanicalExtent` alanını satırdaki camsız mekaniklerle böler.
 * Camı bulunamayan ya da `glass` olmayan `segmentId` (olmamalı, §3j/1) camsız
 * gibi davranır.
 */
function mechanicalSlice(
  layer: MechanicalLayer,
  row: readonly MechanicalLayer[],
  segments: readonly WidthSegment[],
  segmentRanges: readonly SegmentRange[],
  body: BodyRect,
  extent: { left: number; right: number }
): { left: number; width: number; mate: MechanicalLayer | null } {
  const glassRange = (candidate: MechanicalLayer): SegmentRange | undefined => {
    if (candidate.segmentId === null) return undefined;
    const index = segments.findIndex((segment) => segment.id === candidate.segmentId);
    return index === -1 || segments[index].kind !== 'glass' ? undefined : segmentRanges[index];
  };

  // Aynı camdaki üst ve alt cam plise tek dilimi paylaşır (Revize AB/9): dilim sayısı `assignSlices`te.
  const range = glassRange(layer);
  const peers = range === undefined ? row.filter((peer) => glassRange(peer) === undefined) : row.filter((peer) => peer.segmentId === layer.segmentId);
  const slices = assignSlices(peers);
  const at = peers.indexOf(layer);
  const mateAt = slices.mate[at];
  const mate = mateAt === null ? null : peers[mateAt];
  const area =
    range === undefined ? extent : { left: Math.max(range.left, body.left), right: Math.min(range.left + range.width, body.right) };
  return { ...equalSlice(area, slices.count, slices.index[at]), mate };
}

/**
 * Ürün katmanlarının tuvaldeki yerleşimini hesaplar (Ölçü Modeli v2 §3g).
 * Sonuç **çizim sırasında** (§3i-E3/1): duvar kağıdı → güneşlik → tül → mekanikler → fon → rustik
 * (yalnız köşe noktaları; alttan üste); çipler ve not işaretleri bunların üstünde ayrıca çizilir.
 *
 * - Tül: gövdenin tam genişliği (duvar dahil, tül duvara taşabilir), tam yükseklik.
 * - Fon: tam yükseklik, `FON_WIDTH_RATIO` × gövde genişliği (sabit model, Revize AP: ölçü yalnız etikette); sol fon sol
 *   kenara, sağ fon sağ kenara yaslı. Oran gövdenin dp genişliğine uygulanır
 *   (parça çizimi orantısız olsa bile).
 * - Mekanikler (§3g-5, §3j/5): tür başına bir satır (`mechanicalRows`); her
 *   mekanik kendi camında (cam yoksa gövdede) eşit dilimlenir, satırlar alt alta durur. Ürün ölçüsü çizim boyutunu değiştirmez.
 *
 * Piksel çalışır — çağıran `WindowFrame` ölçülmüş tuval koordinatlarını
 * verir. Gövde ölçülmemişse (ilk kare) boş liste döner.
 */
/** Dokunma önceliği (Teslim AY2), üstten alta: rustik, fon, mekanik, tül, güneşlik, duvar kağıdı. */
function hitRank(type: ProductLayer['type']): number {
  if (type === 'rustik') return 0;
  if (type === 'fon') return 1;
  if (isMechanicalType(type)) return 2;
  if (type === 'tul') return 3;
  if (type === 'guneslik') return 4;
  return 5;
}

/**
 * Noktadaki katman idlerini dokunma önceliğine göre sıralar (tablet `layersAtPoint` ile aynı sıra). Çizim sırası
 * artık öncelikten farklı olduğundan DOM sırasından okuyan panel bunu kullanır. `layers` id + tür verir (placement ya da
 * katman); aynı türde gelen id sırası korunur, listede olmayan id sona gider.
 */
export function sortLayerIdsByHitPriority(ids: readonly string[], layers: readonly Pick<LayerPlacement, 'id' | 'type'>[]): string[] {
  const typeById = new Map(layers.map((layer) => [layer.id, layer.type] as const));
  const rank = (id: string): number => {
    const type = typeById.get(id);
    return type === undefined ? 6 : hitRank(type);
  };
  return ids
    .map((id, index) => ({ id, index }))
    .sort((a, b) => rank(a.id) - rank(b.id) || a.index - b.index)
    .map(({ id }) => id);
}

export function productLayerPlacements(
  layers: readonly ProductLayer[],
  segments: readonly WidthSegment[],
  segmentRanges: readonly SegmentRange[],
  body: BodyRect,
  _total: Measurement,
  windowHeights?: { leftHeight: Measurement; rightHeight: Measurement },
  ribbonSpacingCm: number | null = null
): LayerPlacement[] {
  const bodyWidth = body.right - body.left;
  const bodyHeight = body.bottom - body.top;
  if (bodyWidth <= 0 || bodyHeight <= 0) return [];

  const wallpapers: LayerPlacement[] = [];
  const guneslikler: LayerPlacement[] = [];
  const tuls: LayerPlacement[] = [];
  const fons: LayerPlacement[] = [];
  const mechanicals: LayerPlacement[] = [];
  const rustiks: LayerPlacement[] = [];

  const rows = mechanicalRows(layers.filter(isMechanicalLayer));
  const extent = mechanicalExtent(segments, segmentRanges, body);

  // Etiket sütunu (C4-d): tek tül ya da tül kanatları (tek satır, kanatlar yan yana) + güneşlikler.
  const tulLayers = layers.filter((layer) => layer.type === 'tul');
  const guneslikLayers = layers.filter((layer) => layer.type === 'guneslik');
  const wallpaperLayers = layers.filter((layer) => layer.type === 'duvar_kagidi');
  const columnRows = (tulLayers.length > 0 ? 1 : 0) + guneslikLayers.length + wallpaperLayers.length;

  // Tek satırda kutu boyu kendi ölçüsünden (Teslim Z). Tam genişlikli panel etiketi varsa kutu altı en çok
  // `body.bottom - 2 × LABEL_HEIGHT_DP`; etiket şeridi GERÇEK bitiş hizasından başlar.
  const bottomLimit = body.bottom - (columnRows > 0 ? Math.max(MECHANICAL_BOTTOM_GAP_DP, 2 * LABEL_HEIGHT_DP) : MECHANICAL_BOTTOM_GAP_DP);
  const fitFor = (owner: MechanicalLayer): MechanicalBoxFit | undefined => {
    if (rows.length !== 1) return undefined;
    const ratio = mechanicalHeightRatio(owner.height, windowHeights);
    return ratio === null ? undefined : { ratio, bottomLimit };
  };
  // Satırın sahibi için kutu (çiftin tam kutusu; üst/alt cam plisede kendi kutusu, Revize AB/10-11). Önbellekli.
  const ownerBoxes = new Map<string, { x: number; y: number; width: number; height: number }>();
  const ownerBox = (owner: MechanicalLayer) => {
    const cached = ownerBoxes.get(owner.id);
    if (cached !== undefined) return cached;
    const rowIndex = rows.findIndex((row) => row.includes(owner));
    const slice = mechanicalSlice(owner, rows[rowIndex], segments, segmentRanges, body, extent);
    const rowInfo = { index: rowIndex, count: rows.length };
    const pane = layerPane(owner);
    let box: { x: number; y: number; width: number; height: number };
    if (pane === null) {
      box = mechanicalBox(slice, body, rowInfo, fitFor(owner));
    } else if (rows.length > 1) {
      // İki ve daha çok satır: eşli kutular bandı ikiye böler, eşsiz tam bant kalır.
      const full = mechanicalBox(slice, body, rowInfo);
      box = slice.mate === null ? full : pairPartBox(full, pane);
    } else {
      const own = mechanicalBox(slice, body, rowInfo, fitFor(owner));
      let height = own.height;
      const available = Math.max(bottomLimit - own.y, 0);
      if (slice.mate !== null) {
        const mateHeight = mechanicalBox(slice, body, rowInfo, fitFor(slice.mate)).height;
        const room = available - MECHANICAL_PANE_GAP_DP;
        if (height + mateHeight > room && room > 0) height *= room / (height + mateHeight);
      }
      box = { ...own, height, y: pane === 'lower' ? Math.max(bottomLimit - height, own.y) : own.y };
    }
    ownerBoxes.set(owner.id, box);
    return box;
  };
  const singleRowOwners = rows.length === 1 ? rows[0] : [];
  let measuredEnd: number | undefined;
  if (singleRowOwners.some((owner) => fitFor(owner) !== undefined || layerPane(owner) === 'lower')) {
    // En uzun kutunun bittiği hiza (ölçüsüz komşu kutu sabit oranıyla katılır).
    measuredEnd = Math.max(
      ...singleRowOwners.map((owner) => {
        const box = ownerBox(owner);
        return box.y + box.height;
      })
    );
  }
  const column = fullWidthLabelLayout(body, rows.length, columnRows, measuredEnd);
  const columnLine = (line: number) => ({
    labelTop: column.tops[line],
    labelLine: line,
    // Bu satırın altındaki yer: sonraki GÖRÜNEN etiketin üstüne kadar, sonuncuysa gövde altına kadar (T4).
    labelRoom: (line + 1 < column.visibleCount ? column.tops[line + 1] : body.bottom) - column.tops[line],
    ...(column.nameOnly ? { labelNameOnly: true } : {}),
    ...(line >= column.visibleCount ? { labelHidden: true } : {}),
  });

  for (const layer of layers) {
    if (layer.type === 'duvar_kagidi') {
      // Duvar kağıdı (Teslim Revize L2): güneşlik gibi tam gövde düz panel, güneşliğin de ARKASINDA
      // (en altta) çizilir; etiketi tül/güneşliklerden sonra aynı sütuna girer.
      wallpapers.push({
        id: layer.id,
        type: layer.type,
        shape: 'panel',
        ...columnLine((tulLayers.length > 0 ? 1 : 0) + guneslikLayers.length + wallpaperLayers.indexOf(layer)),
        labelX: body.left,
        labelWidth: bodyWidth,
        included: layer.included,
        x: body.left,
        y: body.top,
        width: bodyWidth,
        height: bodyHeight,
      });
    } else if (layer.type === 'guneslik') {
      // Güneşlik pencereyi kaplayan desensiz düz kumaş, tülün ARKASINDA (C4-c).
      guneslikler.push({
        id: layer.id,
        type: layer.type,
        shape: 'panel',
        ...columnLine((tulLayers.length > 0 ? 1 : 0) + guneslikLayers.indexOf(layer)),
        ...optionsOf(layer),
        labelX: body.left,
        labelWidth: bodyWidth,
        included: layer.included,
        x: body.left,
        y: body.top,
        width: bodyWidth,
        height: bodyHeight,
      });
    } else if (layer.type === 'tul') {
      // Tek tül tam genişlik; iki ve daha çok tül ortadan açılan eşit kanatlar (C4-b).
      const index = tulLayers.indexOf(layer);
      const count = tulLayers.length;
      const width = bodyWidth / count;
      const x = body.left + index * width;
      tuls.push({
        id: layer.id,
        type: layer.type,
        shape: 'panel',
        ...columnLine(0),
        ...(count >= 2 ? { wing: { index, count } } : {}),
        ...optionsOf(layer),
        labelX: x,
        labelWidth: width,
        included: layer.included,
        x,
        y: body.top,
        width,
        height: bodyHeight,
      });
    } else if (layer.type === 'fon') {
      const width = bodyWidth * FON_WIDTH_RATIO;
      // Kök (M6/4): duvara yaslı fonda o duvar parçasının ÇİZİLEN orta x'i, yoksa gövde kenarı. Aynı yerdeki
      // k. fon içe doğru `k × 10 dp` kayar (sıra `productLayers` sırası). Gövdeyi aşan kısım çizicide kırpılır.
      const wallIndex = layer.segmentId === null ? -1 : segments.findIndex((segment) => segment.id === layer.segmentId);
      const wallRange = wallIndex === -1 ? undefined : segmentRanges[wallIndex];
      const root = wallRange !== undefined ? wallRange.left + wallRange.width / 2 : layer.side === 'left' ? body.left : body.right;
      const rank = layers.filter(
        (other, otherIndex) => other.type === 'fon' && other.side === layer.side && (other.segmentId ?? null) === (layer.segmentId ?? null) && otherIndex < layers.indexOf(layer)
      ).length;
      const shift = rank * FON_STACK_OFFSET_DP;
      const x = layer.side === 'left' ? root + shift : root - width - shift;
      // "FON" tül şeridinde, tül etiketiyle aynı hizada (§3i-E3/3).
      const labelTop = tulLabelTop(body, rows.length, measuredEnd);
      const labelSpan = fonLabelSpan({ x, y: body.top, width, height: bodyHeight, side: layer.side, ...optionsOf(layer) }, labelTop);
      fons.push({
        id: layer.id,
        type: 'fon',
        shape: 'panel',
        side: layer.side,
        included: layer.included,
        ...optionsOf(layer),
        labelTop,
        labelRoom: body.bottom - labelTop,
        // Etiket satırı gövde altına taşıyorsa (tül yokken kutu altı şeridi dar) gizlenir (Revize AA/7).
        ...(labelTop + LABEL_HEIGHT_DP > body.bottom + 1e-9 ? { labelHidden: true } : {}),
        labelX: labelSpan.left,
        labelWidth: labelSpan.width,
        x,
        y: body.top,
        width,
        height: bodyHeight,
      });
    } else if (layer.type === 'rustik') {
      // Rustik şekil çizmez: iki nokta ve arasında çizgi (H7). Tuvalde yazısı yok (`labelWidth` 0).
      rustiks.push({
        id: layer.id,
        type: 'rustik',
        shape: 'panel',
        labelTop: body.top,
        labelX: body.left,
        labelWidth: 0,
        included: layer.included,
        x: body.left,
        y: body.top,
        width: bodyWidth,
        height: bodyHeight,
        rustikRow: 0,
        rustikLined: false,
        rustikLength: formatMeasurement(layer.width),
      });
    } else {
      // Çiftin izleyici bölmesi (L3) başlangıç bölmesiyle aynı dilimi/satırı paylaşır: yeri başlangıçtan okunur.
      const follower = isPairFollowerPart(layer.pairPart);
      const owner = follower
        ? layers.find(
            (candidate): candidate is MechanicalLayer =>
              isMechanicalLayer(candidate) &&
              candidate.pairId !== null &&
              candidate.pairId === layer.pairId &&
              !isPairFollowerPart(candidate.pairPart)
          )
        : layer;
      const rowIndex = owner === undefined ? -1 : rows.findIndex((row) => row.includes(owner));
      if (owner === undefined || rowIndex === -1) continue; // yetim izleyici (olmamalı): çizilmez
      const box = pairPartBox(ownerBox(owner), layer.pairPart);
      mechanicals.push({
        id: layer.id,
        type: layer.type,
        shape: 'box',
        included: layer.included,
        chainSide: drawnChainSide(layer),
        pairPart: layer.pairPart,
        ...(layer.type === 'jaluzi' ? { widthCm: layer.width, ribbonSpacingCm } : {}),
        ...optionsOf(layer),
        // Tül storun perde rengi TEKtir, başlangıç bölmesinde saklanır (Revize AQ): stor bölmesi de onu okur.
        ...(follower && layer.type === 'tul_stor' && owner.type === 'tul_stor' && owner.options !== undefined
          ? { options: { ...(layer.options ?? owner.options), color: owner.options.color ?? null } }
          : {}),
        labelTop: 0, // dikey/yatay yerleşim `ProductLayerLabels`te kutudan hesaplanır
        ...box,
        labelX: box.x,
        labelWidth: box.width,
      });
    }
  }

  placeRustiks(layers, rustiks, [...guneslikler, ...tuls, ...fons], body);
  dropMechanicalLabelsBelowRustik(mechanicals, rustiks);
  return [...wallpapers, ...guneslikler, ...tuls, ...mechanicals, ...fons, ...rustiks];
}

/**
 * Rustik bandının alt sınırı (Teslim AZ3): atanmış Rustik'lerin en altındaki etiketin `bottom`u, etiketi gizliyse o katın
 * başlık alt kenarı. Atanmış Rustik yoksa `null` (bant yok).
 */
export function rustikBandBottom(rustiks: readonly LayerPlacement[]): number | null {
  let bottom: number | null = null;
  for (const rustik of rustiks) {
    if (rustik.type !== 'rustik' || rustik.rustikLined !== true) continue;
    const label = rustikLabel(rustik, RUSTIK_KNOB_RADIUS_DP);
    const edge = label !== null ? label.bottom : rustikCenters(rustik, RUSTIK_KNOB_RADIUS_DP)[0].y + RUSTIK_KNOB_RADIUS_DP;
    bottom = bottom === null ? edge : Math.max(bottom, edge);
  }
  return bottom;
}

/**
 * Mekanik etiketlerini Rustik bandının altına indirir (Teslim AZ3): kutunun üstü bandın üstündeyse `labelDrop` =
 * `bandBottom - y` yazılır (etiketin üstü `bandBottom + LABEL_TOP_OFFSET`). Kutunun kendisi değişmez; yerinde günceller.
 */
function dropMechanicalLabelsBelowRustik(mechanicals: LayerPlacement[], rustiks: readonly LayerPlacement[]): void {
  const band = rustikBandBottom(rustiks);
  if (band === null) return;
  for (const placement of mechanicals) {
    if (placement.shape === 'box' && placement.y < band) placement.labelDrop = band - placement.y;
  }
}

/**
 * Rustik yerleşimi (H7). Atandığı katmanların ÇİZİLEN dikdörtgenlerinin birleşiminin sol ve sağ kenarı
 * rustiğin iki ucu olur (yeni ölçü uydurulmaz). Fon içeren rustik kat 0'da (gövdenin üst kenarı), fon
 * içermeyen (yalnız tül/güneşlik) kat 1'de. Aynı katta yatayda kesişen iki rustikte sonra eklenen bir kat
 * aşağı iner. Ataması boş rustik gövdenin üst iki köşesinde kalır, çizgisiz, çakışmaya katılmaz.
 * `rustiks` yerinde güncellenir.
 */
function placeRustiks(layers: readonly ProductLayer[], rustiks: LayerPlacement[], attachable: readonly LayerPlacement[], body: BodyRect): void {
  const taken: { row: number; left: number; right: number }[] = [];
  for (const placement of rustiks) {
    const layer = layers.find((candidate) => candidate.id === placement.id);
    if (layer === undefined || layer.type !== 'rustik') continue;
    const attached = attachable.filter((candidate) => (layer.attachedLayerIds ?? []).includes(candidate.id));
    if (attached.length === 0) continue;
    // Gövdeyi aşan fon (orta fon, kaydırılmış fon) kırpılarak çizilir; rustik ucu çizilen alandan alınır (M6/9).
    const left = Math.max(Math.min(...attached.map((candidate) => candidate.x)), body.left);
    const right = Math.min(Math.max(...attached.map((candidate) => candidate.x + candidate.width)), body.right);
    let row = attached.some((candidate) => candidate.type === 'fon') ? 0 : 1;
    while (taken.some((other) => other.row === row && other.left < right && left < other.right)) row += 1;
    taken.push({ row, left, right });
    placement.x = left;
    placement.width = right - left;
    placement.rustikRow = row;
    placement.rustikLined = true;
  }
}
