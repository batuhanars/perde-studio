import type { DikeyStorOptions, DriveOptions, FonOptions, JaluziOptions, PliseOptions, StorOptions } from '../domain/productOptions';
import { BOX_STROKE_DP, EDGE_STROKE_DP, TUL_LINE_SPACING_DP, verticalPatternLines } from './patternGeometry';
import { type BodyRect, fonEdge, fonOutline, fonSpanAtY, GATHER_HEIGHT_RATIO, type LayerPlacement, type Point, tulGatherOutlines } from './productLayerGeometry';

export { GATHER_HEIGHT_RATIO };

/**
 * Katman detaylarının ortak çizim tarifi (Teslim Revize M1). Saf: RN ve Skia import etmez.
 *
 * Tuvaldeki Skia çizici (`DetailOps`) ve PDF'teki SVG çizici (`detailOpsSvg`) katman detayını
 * YALNIZ buradan okur; ikisi de `DrawOp`u kendi diline çevirir, şekil bilgisi çiziciye yazılmaz.
 * Yeni çizim geometrisi bu dosyada ve testi `layerDetails.test.ts`te. Koordinatlar dp, placement ile
 * aynı uzayda (tuvalde gövde koordinatı, PDF'te referans gövde); çizici ölçekler.
 */

export type DetailColor = 'slat' | 'laser' | 'motor' | 'ribbon' | 'trim' | 'pattern' | 'patternFill' | 'frame' | 'storBorder' | 'white' | 'black';

export type DrawOp =
  | { op: 'line'; p1: Point; p2: Point; color: DetailColor; width: number; hex?: string; opacity?: number }
  | { op: 'polyline'; points: Point[]; color: DetailColor; width: number }
  | {
      op: 'rect';
      x: number;
      y: number;
      width: number;
      height: number;
      fill?: DetailColor;
      stroke?: DetailColor;
      strokeWidth?: number;
      radius?: number;
      opacity?: number;
    }
  | { op: 'circle'; center: Point; radius: number; fill?: DetailColor; stroke?: DetailColor; strokeWidth?: number }
  | { op: 'ellipse'; center: Point; rx: number; ry: number; stroke: DetailColor; strokeWidth: number };

type Box = { x: number; y: number; width: number; height: number };

const boxOf = (placement: LayerPlacement): Box => ({ x: placement.x, y: placement.y, width: placement.width, height: placement.height });

function lineOp(x1: number, y1: number, x2: number, y2: number, color: DetailColor, width: number): DrawOp {
  return { op: 'line', p1: { x: x1, y: y1 }, p2: { x: x2, y: y2 }, color, width };
}

// ---------------------------------------------------------------------------
// M2: mekanik desenleri

/** Stor deseni: seyrek ince yatay çizgiler, aralık kutu yüksekliğinin %20'si (kenarlar hariç). */
export const STOR_LINE_SPACING_RATIO = 0.2;
/** Zebra: dolu bant sayısı; bant yüksekliği = kutu / (2 × bant + 1), üstten bir boşlukla başlar. */
export const ZEBRA_BAND_COUNT = 5;
/** Duvar kağıdı nokta ızgarası: aralık ve nokta yarıçapı (dp). */
export const WALLPAPER_DOT_SPACING_DP = 16;
export const WALLPAPER_DOT_RADIUS_DP = 1.5;

function storPattern(box: Box): DrawOp[] {
  const ops: DrawOp[] = [];
  for (let k = 1; k * STOR_LINE_SPACING_RATIO < 1 - 1e-9; k += 1) {
    const y = box.y + box.height * STOR_LINE_SPACING_RATIO * k;
    ops.push(lineOp(box.x, y, box.x + box.width, y, 'pattern', EDGE_STROKE_DP));
  }
  return ops;
}

function zebraBands(box: Box): DrawOp[] {
  const unit = box.height / (2 * ZEBRA_BAND_COUNT + 1);
  return Array.from({ length: ZEBRA_BAND_COUNT }, (_, index): DrawOp => ({
    op: 'rect',
    x: box.x,
    y: box.y + unit * (2 * index + 1),
    width: box.width,
    height: unit,
    fill: 'patternFill',
  }));
}

/** Dikey çizgiler (tül ve dikey stor deseni): `TUL_LINE_SPACING_DP` aralık, iki kenar hariç. */
function verticalPattern(box: Box): DrawOp[] {
  return verticalPatternLines(box, TUL_LINE_SPACING_DP).map((l) => lineOp(l.x, l.y1, l.x, l.y2, 'pattern', EDGE_STROKE_DP));
}

function wallpaperDots(box: Box): DrawOp[] {
  const ops: DrawOp[] = [];
  const r = WALLPAPER_DOT_RADIUS_DP;
  for (let cy = box.y + WALLPAPER_DOT_SPACING_DP / 2; cy + r <= box.y + box.height; cy += WALLPAPER_DOT_SPACING_DP) {
    for (let cx = box.x + WALLPAPER_DOT_SPACING_DP / 2; cx + r <= box.x + box.width; cx += WALLPAPER_DOT_SPACING_DP) {
      ops.push({ op: 'circle', center: { x: cx, y: cy }, radius: r, fill: 'pattern' });
    }
  }
  return ops;
}

// ---------------------------------------------------------------------------
// Teslim Revize BM: katlama perde

/** Ana bölümün kutu yüksekliğine oranı; kalanı etek. */
export const KATLAMA_MAIN_RATIO = 0.84;
export const KATLAMA_FOLD_COUNT = 4;
export const KATLAMA_HEM_WAVE_COUNT = 3;
/** Her kat ve kıvrımın alt kısmındaki gölge: eşit dolu şeritler, yukarıdan aşağı koyulaşır (gradyan yok). */
export const KATLAMA_SHADE_RATIO = 0.45;
export const KATLAMA_SHADE_OPACITIES: readonly number[] = [0.06, 0.12, 0.2];
/** Kat ve kıvrım sınırındaki yatay çizgi. */
export const KATLAMA_LINE_WIDTH_DP = 1.2;
export const KATLAMA_LINE_OPACITY = 0.6;
/** Dolgu bundan koyuysa (WCAG göreli parlaklık) çizgi beyaz, gölge siyah ve bu kat daha opak. */
export const KATLAMA_DARK_LUMINANCE = 0.25;
export const KATLAMA_DARK_SHADE_FACTOR = 1.5;

/** WCAG göreli parlaklık (0-1); `#RRGGBB` değilse `null`. */
function relativeLuminance(hex: string): number | null {
  const match = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (match === null) return null;
  const [r, g, b] = match.slice(1).map((pair) => {
    const channel = parseInt(pair, 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function katlamaFolds(box: Box, fillHex: string | null): DrawOp[] {
  // Renk seçilmemişse dolgu açık stor zeminidir: koyu dal yalnız seçilen renkte.
  const luminance = fillHex === null ? null : relativeLuminance(fillHex);
  const dark = luminance !== null && luminance < KATLAMA_DARK_LUMINANCE;
  const main = box.height * KATLAMA_MAIN_RATIO;
  const heights = [
    ...Array<number>(KATLAMA_FOLD_COUNT).fill(main / KATLAMA_FOLD_COUNT),
    ...Array<number>(KATLAMA_HEM_WAVE_COUNT).fill((box.height - main) / KATLAMA_HEM_WAVE_COUNT),
  ];
  const shades: DrawOp[] = [];
  const lines: DrawOp[] = [];
  let top = box.y;
  heights.forEach((height, piece) => {
    const strip = (height * KATLAMA_SHADE_RATIO) / KATLAMA_SHADE_OPACITIES.length;
    KATLAMA_SHADE_OPACITIES.forEach((opacity, index) => {
      shades.push({
        op: 'rect',
        x: box.x,
        y: top + height * (1 - KATLAMA_SHADE_RATIO) + strip * index,
        width: box.width,
        height: strip,
        fill: dark ? 'black' : 'storBorder',
        opacity: dark ? opacity * KATLAMA_DARK_SHADE_FACTOR : opacity,
      });
    });
    top += height;
    // Son parçanın altı kutu kenarıdır, çizgi çizilmez.
    if (piece < heights.length - 1) {
      lines.push({ op: 'line', p1: { x: box.x, y: top }, p2: { x: box.x + box.width, y: top }, color: dark ? 'white' : 'storBorder', width: KATLAMA_LINE_WIDTH_DP, opacity: KATLAMA_LINE_OPACITY });
    }
  });
  return [...shades, ...lines];
}

// ---------------------------------------------------------------------------
// M3: motor, kurdele, çıta, lazer

/** Motor silindiri: genişlik kutunun %40'ı (en az 22 dp, kutudan büyük olmaz), yükseklik 9 dp, köşe 4,5 dp. */
export const MOTOR_WIDTH_RATIO = 0.4;
export const MOTOR_MIN_WIDTH_DP = 22;
export const MOTOR_HEIGHT_DP = 9;
export const MOTOR_RADIUS_DP = 4.5;
/** Silindirin ucundaki dikey ayraç çizgisinin silindir ucuna uzaklığı (dp). */
export const MOTOR_SEPARATOR_INSET_DP = 6;
/**
 * Redüktör (jaluzi, Revize T5): motor silindiri yerinde ve rengiyle ama motor genişliğinin %60'ı kadar kısa kutu;
 * dış ucundan aşağı ince dikey çubuk (uzunluk kutu yüksekliğinin %35'i, gövde altını geçmez) ve çubuğun ucunda içi boş
 * küçük halka. Zincir çizgisinin yerine geçer (`drawnChainSide` redüktörde `null`).
 */
export const REDUCER_WIDTH_RATIO = 0.6;
export const REDUCER_ROD_LENGTH_RATIO = 0.35;
export const REDUCER_ROD_WIDTH_DP = 1.5;
export const REDUCER_RING_RADIUS_DP = 3;
export const REDUCER_RING_STROKE_DP = 1.5;

function reducerShape(box: Box, body: BodyRect, drive: DriveOptions | null): DrawOp[] {
  if (drive === null || drive.kind !== 'reducer' || drive.side === null) return [];
  const motorWidth = Math.min(box.width, Math.max(box.width * MOTOR_WIDTH_RATIO, MOTOR_MIN_WIDTH_DP));
  const width = motorWidth * REDUCER_WIDTH_RATIO;
  const x = drive.side === 'left' ? box.x : box.x + box.width - width;
  const y = Math.max(box.y - MOTOR_HEIGHT_DP, body.top);
  // Çubuk dış uçtan, halkanın yarıçapı kadar içeride iner; ucundaki halka gövde altına taşmaz.
  const rodX = drive.side === 'left' ? x + REDUCER_RING_RADIUS_DP : x + width - REDUCER_RING_RADIUS_DP;
  const rodTop = y + MOTOR_HEIGHT_DP;
  const rodBottom = Math.max(Math.min(rodTop + box.height * REDUCER_ROD_LENGTH_RATIO, body.bottom - 2 * REDUCER_RING_RADIUS_DP), rodTop);
  return [
    { op: 'rect', x, y, width, height: MOTOR_HEIGHT_DP, fill: 'motor', radius: MOTOR_RADIUS_DP },
    lineOp(rodX, rodTop, rodX, rodBottom, 'motor', REDUCER_ROD_WIDTH_DP),
    { op: 'circle', center: { x: rodX, y: rodBottom + REDUCER_RING_RADIUS_DP }, radius: REDUCER_RING_RADIUS_DP, stroke: 'motor', strokeWidth: REDUCER_RING_STROKE_DP },
  ];
}

/**
 * Jaluzi kurdelesi (Teslim Revize AI): çizgi sayısı katman genişliği ve perdecinin kurdele aralığı ayarından türer,
 * `n = max(2, floor(genişlik / aralık))`, çizgiler kutuda eşit aralıklı (`x = x0 + genişlik × (i + 1) / (n + 1)`).
 * Aralık ayardan gelir (`ShopSettings.ribbonSpacingCm`), hazır değer yok. Aralık boş/pozitif değilse ya da katman
 * genişliği boşsa eski sabit konumlar (`RIBBON_POSITIONS`).
 */
export const RIBBON_POSITIONS: readonly number[] = [0.33, 0.67];
export const RIBBON_WIDTH_DP = 3;

/** Kurdele çizgilerinin kutu içi oranları (0-1); tuval ve PDF aynı fonksiyondan çizer. */
export function ribbonRatios(widthCm: number | null | undefined, spacingCm: number | null | undefined): readonly number[] {
  if (widthCm === null || widthCm === undefined || !(widthCm > 0)) return RIBBON_POSITIONS;
  if (spacingCm === null || spacingCm === undefined || !(spacingCm > 0)) return RIBBON_POSITIONS;
  return evenRatios(Math.max(2, Math.floor(widthCm / spacingCm)));
}

function evenRatios(count: number): number[] {
  return Array.from({ length: count }, (_, index) => (index + 1) / (count + 1));
}

/** Kurdele çizgisi üst sınırı: kutu genişliğinin her 2 dp'sine en çok bir çizgi (çok küçük aralık binlerce çizgi üretmesin). */
export const RIBBON_MIN_GAP_DP = 2;
/** Çizgi kalınlığının komşu çizgi aralığına oranı; aralık dar olunca çizgi incelir. */
export const RIBBON_WIDTH_GAP_RATIO = 0.3;

/**
 * Sıkışma kuralı (tek yer): çizgi kalınlığı komşu çizgi aralığından türer, `clamp(aralık × 0.3, 1, RIBBON_WIDTH_DP)`.
 * Renkli kurdelenin alt çizgisi `kalınlık + min(2, kalınlık × 2 / 3)`. Aralık 10 dp ve üstünde 3 ve 5 dp aynen.
 */
export function ribbonStrokeWidths(gapDp: number): { line: number; under: number } {
  const line = Math.min(Math.max(gapDp * RIBBON_WIDTH_GAP_RATIO, 1), RIBBON_WIDTH_DP);
  return { line, under: line + Math.min(2, (line * 2) / 3) };
}
/** Stor çıtası: 3 dp çizgi; en alttaki çıta alt kenardan 1,5 dp içeride. */
export const SLAT_WIDTH_DP = 3;
export const SLAT_BOTTOM_INSET_DP = 1.5;
/** Lazer şeridi: çıtasız storda altta, alt kenardan %6 yukarıda ve kutunun %18'i kadar; çıtalıda en çok kutunun %20'si. */
export const LASER_BOTTOM_GAP_RATIO = 0.06;
export const LASER_STRIP_RATIO = 0.18;
export const LASER_MAX_STRIP_RATIO = 0.2;
export const LASER_STROKE_DP = 1;

function driveOf(placement: LayerPlacement): DriveOptions | null {
  return (placement.options as { drive?: DriveOptions } | null | undefined)?.drive ?? null;
}

/** Motor (otomasyon dahil), yönü (köşe) seçilmişse kutunun üstünde silindir; yön boşsa çizilmez. */
function motorCylinder(box: Box, body: BodyRect, drive: DriveOptions | null): DrawOp[] {
  if (drive === null || drive.kind !== 'motor' || drive.side === null) return [];
  const width = Math.min(box.width, Math.max(box.width * MOTOR_WIDTH_RATIO, MOTOR_MIN_WIDTH_DP));
  const x = drive.side === 'left' ? box.x : box.x + box.width - width;
  const y = Math.max(box.y - MOTOR_HEIGHT_DP, body.top);
  const separatorX = drive.side === 'left' ? x + width - MOTOR_SEPARATOR_INSET_DP : x + MOTOR_SEPARATOR_INSET_DP;
  return [
    { op: 'rect', x, y, width, height: MOTOR_HEIGHT_DP, fill: 'motor', radius: MOTOR_RADIUS_DP },
    lineOp(separatorX, y, separatorX, y + MOTOR_HEIGHT_DP, 'pattern', EDGE_STROKE_DP),
  ];
}

/**
 * Jaluzi kurdelesi. Renk seçilmemişse bugünkü tek çizgi; seçilmişse (N2) her kurdele iki çizgi: altta `'ribbon'` rengi
 * iki dp daha kalın (beyaz/krem kurdele de görünsün), üstte seçilen hex.
 */
function ribbonLines(box: Box, hex: string | null, widthCm: number | null | undefined, spacingCm: number | null | undefined): DrawOp[] {
  let ratios = ribbonRatios(widthCm, spacingCm);
  // Üst sınır yalnız çizim: sınıra takılınca da eşit dağılır.
  const cap = Math.floor(box.width / RIBBON_MIN_GAP_DP);
  if (ratios.length > cap) ratios = evenRatios(Math.max(cap, 0));
  const { line, under } = ribbonStrokeWidths(box.width / (ratios.length + 1));
  return ratios.flatMap((ratio): DrawOp[] => {
    const x = box.x + box.width * ratio;
    if (hex === null) return [lineOp(x, box.y, x, box.y + box.height, 'ribbon', line)];
    return [
      lineOp(x, box.y, x, box.y + box.height, 'ribbon', under),
      { op: 'line', p1: { x, y: box.y }, p2: { x, y: box.y + box.height }, color: 'ribbon', width: line, hex },
    ];
  });
}

/** Çıtalar alttan yukarı: `y_k = alt − k × yükseklik / n` (k ≥ 1), `k = 0` alt kenardan 1,5 dp içeride. */
export function slatYs(box: Box, count: number): number[] {
  const bottom = box.y + box.height;
  return Array.from({ length: Math.max(count, 0) }, (_, k) => (k === 0 ? bottom - SLAT_BOTTOM_INSET_DP : bottom - (k * box.height) / count));
}

function slatLines(box: Box, count: number): DrawOp[] {
  return slatYs(box, count).map((y) => lineOp(box.x, y, box.x + box.width, y, 'slat', SLAT_WIDTH_DP));
}

/** Kare hücreli çarpı şeridinin hücreleri: iki çapraz çizgi, `laser`, 1 dp. */
function cross(x: number, y: number, size: number): DrawOp[] {
  return [lineOp(x, y, x + size, y + size, 'laser', LASER_STROKE_DP), lineOp(x + size, y, x, y + size, 'laser', LASER_STROKE_DP)];
}

/** Yatay lazer şeridi (stor): üst ve alt çizgi + `size` genişliğinde çarpılar, kutu boyunca ortalı. */
function horizontalLaser(box: Box, top: number, size: number): DrawOp[] {
  if (size <= 0) return [];
  const ops: DrawOp[] = [
    lineOp(box.x, top, box.x + box.width, top, 'laser', LASER_STROKE_DP),
    lineOp(box.x, top + size, box.x + box.width, top + size, 'laser', LASER_STROKE_DP),
  ];
  if (size < 1) return ops;
  const count = Math.floor(box.width / size + 1e-9);
  const start = box.x + (box.width - count * size) / 2;
  for (let i = 0; i < count; i += 1) ops.push(...cross(start + i * size, top, size));
  return ops;
}

/** Lazer şeridinin üst kenarı ve yüksekliği (tek yer: çizim ve etiket bölgesi aynı oranları okur). */
function storLaserStrip(box: Box, slatCount: number): { top: number; size: number } {
  if (slatCount >= 2) {
    const [lowest, next] = slatYs(box, slatCount);
    const gap = lowest - next;
    const size = Math.min(gap, box.height * LASER_MAX_STRIP_RATIO);
    return { top: (lowest + next) / 2 - size / 2, size };
  }
  const size = box.height * LASER_STRIP_RATIO;
  const bottom = box.y + box.height * (1 - LASER_BOTTOM_GAP_RATIO);
  return { top: bottom - size, size };
}

function storLaser(box: Box, slatCount: number): DrawOp[] {
  const { top, size } = storLaserStrip(box, slatCount);
  return horizontalLaser(box, top, size);
}

/**
 * Etiketin yerleşeceği bölge için placement (Revize AF/1): lazerli dikey storda kutu, lazer şeridinin üstünde kalan
 * kısma kısaltılır; etiket kararı ve yerleşimi bu kısaltılmış kutuyla yapılır (şeridin üstüne çıkılmaz). Diğer her
 * placement aynen döner. Yalnız etiket hesaplarında kullanılır; şekil çizimi gerçek kutuyu okur.
 */
export function labelRegionPlacement<T extends LayerPlacement>(placement: T): T {
  // Rustik bandı (Teslim AZ3): etiket kutunun tepesinden `labelDrop` aşağıdan başlar, kalan yükseklik buna göre küçülür.
  const drop = placement.shape === 'box' ? (placement.labelDrop ?? 0) : 0;
  const top = placement.y + drop;
  const laserBottom =
    placement.type === 'dikey_stor' && (placement.options as DikeyStorOptions | undefined)?.laser === true
      ? storLaserStrip(boxOf(placement), 0).top
      : placement.y + placement.height;
  if (drop <= 0 && laserBottom === placement.y + placement.height) return placement;
  return { ...placement, y: top, height: Math.max(laserBottom - top, 0) };
}

// ---------------------------------------------------------------------------
// M4: plise türleri (taramanın üstüne, `frame` renginde)

/** Vidalı: dört köşede dolu daire, köşeden içeride. */
export const PLISE_SCREW_RADIUS_DP = 2.5;
export const PLISE_SCREW_INSET_DP = 5;
/** Yapışkanlı: üstte ve altta kutu yüksekliğinin %10'u şerit; şeridin içindeki dalga. */
export const PLISE_ADHESIVE_STRIP_RATIO = 0.1;
export const PLISE_WAVE_LENGTH_DP = 12;
export const PLISE_WAVE_AMPLITUDE_RATIO = 0.3;
/** Slim: üst ve alt kenarda kalın çizgi. */
export const PLISE_SLIM_WIDTH_DP = 4;
/** Kancalı: dört köşede kutunun dışına (üstte yukarı, altta aşağı) taşan kanca (5 noktalı polyline). */
export const PLISE_HOOK_HEIGHT_DP = 6;
export const PLISE_HOOK_WIDTH_DP = 1.5;
/** Portray: kutunun %12 içinde ikinci dikdörtgen. */
export const PLISE_PORTRAY_INSET_RATIO = 0.06;
export const PLISE_PORTRAY_WIDTH_DP = 1.5;

function wavePolyline(x: number, width: number, centerY: number, amplitude: number): Point[] {
  const steps = Math.max(Math.ceil(width / (PLISE_WAVE_LENGTH_DP / 4)), 4);
  return Array.from({ length: steps + 1 }, (_, i) => {
    const px = x + (width * i) / steps;
    return { x: px, y: centerY + amplitude * Math.sin(((px - x) / PLISE_WAVE_LENGTH_DP) * 2 * Math.PI) };
  });
}

function pliseDecoration(box: Box, options: PliseOptions | undefined, pairPart: LayerPlacement['pairPart']): DrawOp[] {
  // Çiftli sistemde iki yarı mevcut, türlerin süsü yok.
  if (options === undefined || options.kind === null || options.kind === 'double' || (pairPart ?? null) !== null) return [];
  const right = box.x + box.width;
  const bottom = box.y + box.height;
  switch (options.kind) {
    case 'screwed': {
      const inset = Math.min(PLISE_SCREW_INSET_DP, box.width / 2, box.height / 2);
      return [box.x + inset, right - inset].flatMap((cx) =>
        [box.y + inset, bottom - inset].map((cy): DrawOp => ({ op: 'circle', center: { x: cx, y: cy }, radius: PLISE_SCREW_RADIUS_DP, fill: 'frame' }))
      );
    }
    case 'adhesive': {
      const strip = box.height * PLISE_ADHESIVE_STRIP_RATIO;
      return [box.y, bottom - strip].flatMap((top): DrawOp[] => [
        { op: 'rect', x: box.x, y: top, width: box.width, height: strip, stroke: 'frame', strokeWidth: EDGE_STROKE_DP },
        { op: 'polyline', points: wavePolyline(box.x, box.width, top + strip / 2, strip * PLISE_WAVE_AMPLITUDE_RATIO), color: 'frame', width: EDGE_STROKE_DP },
      ]);
    }
    case 'slim':
      return [box.y + PLISE_SLIM_WIDTH_DP / 2, bottom - PLISE_SLIM_WIDTH_DP / 2].map((y) => lineOp(box.x, y, right, y, 'frame', PLISE_SLIM_WIDTH_DP));
    case 'hook': {
      // Dört köşe (Teslim Z): üstte yukarı, altta aşağı taşan (dikey ayna) kanca.
      const hook = (cx: number, dir: 1 | -1, edge: number, up: 1 | -1): DrawOp => ({
        op: 'polyline',
        points: [
          { x: cx, y: edge },
          { x: cx, y: edge - up * PLISE_HOOK_HEIGHT_DP },
          { x: cx + dir * 4, y: edge - up * PLISE_HOOK_HEIGHT_DP },
          { x: cx + dir * 4, y: edge - (up * PLISE_HOOK_HEIGHT_DP) / 2 },
          { x: cx + dir * 2, y: edge - (up * PLISE_HOOK_HEIGHT_DP) / 2 },
        ],
        color: 'frame',
        width: PLISE_HOOK_WIDTH_DP,
      });
      return [hook(box.x + 4, 1, box.y, 1), hook(right - 4, -1, box.y, 1), hook(box.x + 4, 1, bottom, -1), hook(right - 4, -1, bottom, -1)];
    }
    case 'portray': {
      const dx = box.width * PLISE_PORTRAY_INSET_RATIO;
      const dy = box.height * PLISE_PORTRAY_INSET_RATIO;
      return [{ op: 'rect', x: box.x + dx, y: box.y + dy, width: box.width - 2 * dx, height: box.height - 2 * dy, stroke: 'frame', strokeWidth: PLISE_PORTRAY_WIDTH_DP }];
    }
  }
}

// ---------------------------------------------------------------------------
// M5: fon rengi, süsler, toplama

/** Saçak: kenar boyunca 7 dp aralıkla dışa 6 dp kısa çizgi, 1 dp. */
export const FRINGE_SPACING_DP = 7;
export const FRINGE_LENGTH_DP = 6;
export const FRINGE_WIDTH_DP = 1;
/** Bulyon: 10 dp aralıkla, kenardan dışa 3 dp merkezli 2,5 yarıçaplı dolu daire. */
export const POMPOM_SPACING_DP = 10;
export const POMPOM_OFFSET_DP = 3;
export const POMPOM_RADIUS_DP = 2.5;
/** Bordür: kenardan içe 5 dp kaydırılmış, 5 dp kalın polyline. */
export const BORDER_OFFSET_DP = 5;
export const BORDER_WIDTH_DP = 5;
/** Toplama: yüksekliğin %62'sinde (`GATHER_HEIGHT_RATIO`, geometri dosyasında) elips, `ry` 4 dp, 2 dp çizgi. Tülde her parçanın bağ hizasında, rx = bağ genişliğinin yarısı. */
export const GATHER_RY_DP = 4;
export const GATHER_STROKE_DP = 2;
/** Kenar nokta sayısı (eğri kenar için ince örnekleme). */
const FON_EDGE_STEPS = 48;
/** Dış yönü gövdenin dışına çıkan kenar için pay (dp). */
const BODY_EDGE_TOLERANCE_DP = 0.5;

/** Perde rengi alan tipler (Teslim Revize AQ): fon + tül, güneşlik ve bütün mekanikler. Rustik ve duvar kağıdı almaz. */
const COLORED_TYPES: ReadonlySet<string> = new Set(['tul', 'guneslik', 'fon', 'stor', 'dikey_stor', 'zebra', 'tul_stor', 'jaluzi', 'plise', 'katlama']);

/**
 * Perde katmanının seçilmiş dolgu rengi (hex); seçilmemişse (ya da tipte renk yoksa) `null` ve çizici bugünkü
 * dolgusunu kullanır. Tuval ve PDF çizimi AYNI fonksiyonu okur (bire bir kuralı). Tül storun stor bölmesi rengi
 * başlangıç bölmesinden gelir (`productLayerPlacements` placement `options`ını öyle kurar).
 */
export function layerFillOverride(placement: Pick<LayerPlacement, 'type' | 'options'>): string | null {
  if (!COLORED_TYPES.has(placement.type)) return null;
  return (placement.options as { color?: string | null } | null | undefined)?.color ?? null;
}

/**
 * Panel etiketi (tül, güneşlik, fon) renkli dolguda okunur kalsın diye kutu etiketlerindeki mevcut zemini/konturu
 * ister (Teslim Revize AQ/9). Revize AS: fon da kapsanır (koyu renkli fonda FON okunsun). Renksiz panelde ve renksiz fonda çizim bugünkü gibi.
 */
export function panelLabelNeedsBackdrop(placement: Pick<LayerPlacement, 'type' | 'options'>): boolean {
  return (placement.type === 'tul' || placement.type === 'guneslik' || placement.type === 'fon') && layerFillOverride(placement) !== null;
}

interface EdgeSample {
  point: Point;
  normal: Point;
}

/** Kenar boyunca eşit yay uzunluğu aralığıyla örnekler (ilk örnek yarım aralıkta, uçlara yapışmaz). */
function sampleEdge(edge: { points: Point[]; normals: Point[] }, spacing: number): EdgeSample[] {
  const cumulative = [0];
  for (let i = 1; i < edge.points.length; i += 1) {
    cumulative.push(cumulative[i - 1] + Math.hypot(edge.points[i].x - edge.points[i - 1].x, edge.points[i].y - edge.points[i - 1].y));
  }
  const total = cumulative[cumulative.length - 1];
  const samples: EdgeSample[] = [];
  let segment = 0;
  for (let at = spacing / 2; at <= total + 1e-9; at += spacing) {
    while (segment < cumulative.length - 2 && cumulative[segment + 1] < at) segment += 1;
    const span = cumulative[segment + 1] - cumulative[segment];
    const t = span === 0 ? 0 : Math.min((at - cumulative[segment]) / span, 1);
    const a = edge.points[segment];
    const b = edge.points[segment + 1];
    const na = edge.normals[segment];
    const nb = edge.normals[segment + 1];
    const nx = na.x + (nb.x - na.x) * t;
    const ny = na.y + (nb.y - na.y) * t;
    const length = Math.hypot(nx, ny) || 1;
    samples.push({ point: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }, normal: { x: nx / length, y: ny / length } });
  }
  return samples;
}

/** Fon süsleri (saçak, bulyon, bordür): seçilen ekran kenarı boyunca; gövde kenarına yaslı kenarda dış yön içe çevrilir. */
function fonTrims(placement: LayerPlacement, body: BodyRect, options: FonOptions): DrawOp[] {
  const outline = fonOutline(placement);
  const ops: DrawOp[] = [];
  const edgeOf = (side: 'left' | 'right') => {
    const edge = fonEdge(outline, side, FON_EDGE_STEPS);
    const xs = edge.points.map((p) => p.x);
    // Dış yön gövdenin dışına çıkıyorsa (kenar gövde kenarında ya da ötesinde) saçak ve bulyon içe çizilir.
    const flush = side === 'left' ? Math.min(...xs) <= body.left + BODY_EDGE_TOLERANCE_DP : Math.max(...xs) >= body.right - BODY_EDGE_TOLERANCE_DP;
    return { edge, direction: flush ? -1 : 1 };
  };
  if (options.border !== null) {
    const { edge } = edgeOf(options.border);
    ops.push({
      op: 'polyline',
      points: edge.points.map((p, i) => ({ x: p.x - edge.normals[i].x * BORDER_OFFSET_DP, y: p.y - edge.normals[i].y * BORDER_OFFSET_DP })),
      color: 'trim',
      width: BORDER_WIDTH_DP,
    });
  }
  if (options.fringe !== null) {
    const { edge, direction } = edgeOf(options.fringe);
    for (const { point, normal } of sampleEdge(edge, FRINGE_SPACING_DP)) {
      ops.push(
        lineOp(point.x, point.y, point.x + normal.x * direction * FRINGE_LENGTH_DP, point.y + normal.y * direction * FRINGE_LENGTH_DP, 'trim', FRINGE_WIDTH_DP)
      );
    }
  }
  if (options.pompom !== null) {
    const { edge, direction } = edgeOf(options.pompom);
    for (const { point, normal } of sampleEdge(edge, POMPOM_SPACING_DP)) {
      ops.push({
        op: 'circle',
        center: { x: point.x + normal.x * direction * POMPOM_OFFSET_DP, y: point.y + normal.y * direction * POMPOM_OFFSET_DP },
        radius: POMPOM_RADIUS_DP,
        fill: 'trim',
      });
    }
  }
  return ops;
}

function fonDetails(placement: LayerPlacement, body: BodyRect): DrawOp[] {
  const options = placement.options as FonOptions | undefined;
  if (options === undefined) return [];
  const ops = fonTrims(placement, body, options);
  if (options.gather) {
    const y = placement.y + placement.height * GATHER_HEIGHT_RATIO;
    const span = fonSpanAtY(fonOutline(placement), y);
    ops.push({ op: 'ellipse', center: { x: span.left + span.width / 2, y }, rx: span.width / 2, ry: GATHER_RY_DP, stroke: 'frame', strokeWidth: GATHER_STROKE_DP });
  }
  return ops;
}

/** Toplamalı tülün bağ elipsleri: her parçanın bağ hizasında, dış kenardan bağ genişliği kadar (Revize AC). */
function tulGather(placement: LayerPlacement): DrawOp[] {
  const y = placement.y + placement.height * GATHER_HEIGHT_RATIO;
  return tulGatherOutlines(placement).map((outline): DrawOp => {
    const span = fonSpanAtY(outline, y);
    return { op: 'ellipse', center: { x: span.left + span.width / 2, y }, rx: span.width / 2, ry: GATHER_RY_DP, stroke: 'frame', strokeWidth: GATHER_STROKE_DP };
  });
}

/**
 * Kutunun zemini ve kenarı (iki çizici ortak): plise açık zemin, tül storun tül bölmesi açık dolgu, stor bölmesi stor zemini (N1:
 * artık dolgusuz değil), diğer mekanikler stor zemini. Anahtarlar `SKIA_COLORS` / `DOC_COLORS` anahtarıdır.
 */
export interface BoxBase {
  fill: 'pliseBase' | 'storFill' | 'plainFill' | null;
  border: 'pliseBorder' | 'storBorder';
}

export function boxBase(placement: Pick<LayerPlacement, 'type' | 'pairPart'>): BoxBase {
  if (placement.type === 'plise') return { fill: 'pliseBase', border: 'pliseBorder' };
  if (placement.type === 'tul_stor') return { fill: placement.pairPart === 'tul' ? 'plainFill' : 'storFill', border: 'storBorder' };
  return { fill: 'storFill', border: 'storBorder' };
}

/**
 * Katman için çizilecek detay işlemleri, çizim sırasıyla (alttan üste). Placement `options` ve
 * `pairPart` taşır (`productLayerPlacements`); `body` gövdenin dp dikdörtgeni.
 */
export function layerDetailOps(placement: LayerPlacement, body: BodyRect): DrawOp[] {
  const box = boxOf(placement);
  const drive = driveOf(placement);
  switch (placement.type) {
    case 'stor': {
      const options = placement.options as StorOptions | undefined;
      const ops = storPattern(box);
      ops.push(...slatLines(box, options?.slatCount ?? 0));
      if (options?.laser === true) ops.push(...storLaser(box, options.slatCount));
      return [...ops, ...motorCylinder(box, body, drive)];
    }
    case 'zebra':
      return [...zebraBands(box), ...motorCylinder(box, body, drive)];
    case 'dikey_stor': {
      const options = placement.options as DikeyStorOptions | undefined;
      const ops = verticalPattern(box);
      if (options?.opening === 'center') ops.push(lineOp(box.x + box.width / 2, box.y, box.x + box.width / 2, box.y + box.height, 'frame', BOX_STROKE_DP));
      // Lazer şeridi yataydır, çıtasız normal stordaki gibi (Revize AC).
      if (options?.laser === true) ops.push(...storLaser(box, 0));
      return [...ops, ...motorCylinder(box, body, drive)];
    }
    case 'jaluzi': {
      const options = placement.options as JaluziOptions | undefined;
      return [...(options?.ribbon === true ? ribbonLines(box, options.ribbonColor ?? null, placement.widthCm, placement.ribbonSpacingCm) : []), ...motorCylinder(box, body, drive), ...reducerShape(box, body, drive)];
    }
    case 'fon':
      return fonDetails(placement, body);
    case 'tul':
      return tulGather(placement);
    case 'plise':
      return pliseDecoration(box, placement.options as PliseOptions | undefined, placement.pairPart);
    case 'tul_stor':
      // Tül bölmesi desensiz düz açık dolgu (Revize T3), üstünde tek motor silindiri (Revize AE: çiftin tepesi);
      // stor bölmesi yatay çizgili, motor çizmez.
      return placement.pairPart === 'tul' ? motorCylinder(box, body, drive) : storPattern(box);
    case 'katlama':
      return [...katlamaFolds(box, layerFillOverride(placement)), ...motorCylinder(box, body, drive)];
    case 'duvar_kagidi':
      return wallpaperDots(box);
    default:
      return [];
  }
}

/**
 * Çizicilerin ortak toplu gösterimi: art arda gelen aynı renk ve kalınlıktaki çizgi/polyline'lar tek
 * yola, art arda gelen aynı renkli dolu daireler tek noktalar grubuna toplanır (duvar kağıdı gibi yüzlerce
 * öğe tek çizim öğesi olsun). Sıra korunur; dolu daire dışındaki şekiller kendi başına kalır. Saf.
 */
export type DrawBatch =
  | { kind: 'strokes'; color: DetailColor; width: number; hex?: string; opacity?: number; paths: Point[][] }
  | { kind: 'dots'; color: DetailColor; circles: { center: Point; radius: number }[] }
  | { kind: 'shape'; op: Extract<DrawOp, { op: 'rect' | 'circle' | 'ellipse' }> };

export function batchDrawOps(ops: readonly DrawOp[]): DrawBatch[] {
  const batches: DrawBatch[] = [];
  for (const op of ops) {
    const last = batches[batches.length - 1];
    if (op.op === 'line' || op.op === 'polyline') {
      const path = op.op === 'line' ? [op.p1, op.p2] : op.points;
      if (path.length < 2) continue;
      const hex = op.op === 'line' ? op.hex : undefined;
      const opacity = op.op === 'line' ? op.opacity : undefined;
      if (last?.kind === 'strokes' && last.color === op.color && last.width === op.width && last.hex === hex && last.opacity === opacity) last.paths.push(path);
      else batches.push({ kind: 'strokes', color: op.color, width: op.width, ...(hex === undefined ? {} : { hex }), ...(opacity === undefined ? {} : { opacity }), paths: [path] });
    } else if (op.op === 'circle' && op.fill !== undefined && op.stroke === undefined) {
      if (last?.kind === 'dots' && last.color === op.fill) last.circles.push({ center: op.center, radius: op.radius });
      else batches.push({ kind: 'dots', color: op.fill, circles: [{ center: op.center, radius: op.radius }] });
    } else {
      batches.push({ kind: 'shape', op });
    }
  }
  return batches;
}
