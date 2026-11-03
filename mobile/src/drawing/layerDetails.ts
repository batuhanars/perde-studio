import type { DikeyStorOptions, DriveOptions, JaluziOptions, PliseOptions, StorOptions } from '../domain/productOptions';
import { BOX_STROKE_DP, EDGE_STROKE_DP, TUL_LINE_SPACING_DP, verticalPatternLines } from './patternGeometry';
import type { BodyRect, LayerPlacement, Point } from './productLayerGeometry';

/**
 * Katman detaylarının ortak çizim tarifi (Teslim Revize M1). Saf: RN ve Skia import etmez.
 *
 * Tuvaldeki Skia çizici (`DetailOps`) ve PDF'teki SVG çizici (`detailOpsSvg`) katman detayını
 * YALNIZ buradan okur; ikisi de `DrawOp`u kendi diline çevirir, şekil bilgisi çiziciye yazılmaz.
 * Yeni çizim geometrisi bu dosyada ve testi `layerDetails.test.ts`te. Koordinatlar dp, placement ile
 * aynı uzayda (tuvalde gövde koordinatı, PDF'te referans gövde); çizici ölçekler.
 */

export type DetailColor = 'slat' | 'laser' | 'motor' | 'ribbon' | 'trim' | 'pattern' | 'patternFill' | 'frame';

export type DrawOp =
  | { op: 'line'; p1: Point; p2: Point; color: DetailColor; width: number }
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
// M3: motor, kurdele, çıta, lazer

/** Motor silindiri: genişlik kutunun %40'ı (en az 22 dp, kutudan büyük olmaz), yükseklik 9 dp, köşe 4,5 dp. */
export const MOTOR_WIDTH_RATIO = 0.4;
export const MOTOR_MIN_WIDTH_DP = 22;
export const MOTOR_HEIGHT_DP = 9;
export const MOTOR_RADIUS_DP = 4.5;
/** Silindirin ucundaki dikey ayraç çizgisinin silindir ucuna uzaklığı (dp). */
export const MOTOR_SEPARATOR_INSET_DP = 6;
/** Jaluzi kurdelesi: kutu genişliğinin %33 ve %67 hizasında, 3 dp. */
export const RIBBON_POSITIONS: readonly number[] = [0.33, 0.67];
export const RIBBON_WIDTH_DP = 3;
/** Stor çıtası: 3 dp çizgi; en alttaki çıta alt kenardan 1,5 dp içeride. */
export const SLAT_WIDTH_DP = 3;
export const SLAT_BOTTOM_INSET_DP = 1.5;
/** Lazer şeridi: çıtasız storda altta, alt kenardan %6 yukarıda ve kutunun %18'i kadar; çıtalıda en çok kutunun %20'si. */
export const LASER_BOTTOM_GAP_RATIO = 0.06;
export const LASER_STRIP_RATIO = 0.18;
export const LASER_MAX_STRIP_RATIO = 0.2;
/** Dikey storda lazer şeridi sağ kenarda kutu genişliğinin %18'i. */
export const LASER_VERTICAL_RATIO = 0.18;
export const LASER_STROKE_DP = 1;

function driveOf(placement: LayerPlacement): DriveOptions | null {
  return (placement.options as { drive?: DriveOptions } | null | undefined)?.drive ?? null;
}

/** Motor ya da otomasyon, yönü (köşe) seçilmişse kutunun üstünde silindir; yön boşsa çizilmez. */
function motorCylinder(box: Box, body: BodyRect, drive: DriveOptions | null): DrawOp[] {
  if (drive === null || (drive.kind !== 'motor' && drive.kind !== 'automation') || drive.side === null) return [];
  const width = Math.min(box.width, Math.max(box.width * MOTOR_WIDTH_RATIO, MOTOR_MIN_WIDTH_DP));
  const x = drive.side === 'left' ? box.x : box.x + box.width - width;
  const y = Math.max(box.y - MOTOR_HEIGHT_DP, body.top);
  const separatorX = drive.side === 'left' ? x + width - MOTOR_SEPARATOR_INSET_DP : x + MOTOR_SEPARATOR_INSET_DP;
  return [
    { op: 'rect', x, y, width, height: MOTOR_HEIGHT_DP, fill: 'motor', radius: MOTOR_RADIUS_DP },
    lineOp(separatorX, y, separatorX, y + MOTOR_HEIGHT_DP, 'pattern', EDGE_STROKE_DP),
  ];
}

function ribbonLines(box: Box): DrawOp[] {
  return RIBBON_POSITIONS.map((ratio) => lineOp(box.x + box.width * ratio, box.y, box.x + box.width * ratio, box.y + box.height, 'ribbon', RIBBON_WIDTH_DP));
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

function storLaser(box: Box, slatCount: number): DrawOp[] {
  if (slatCount >= 2) {
    const [lowest, next] = slatYs(box, slatCount);
    const gap = lowest - next;
    const size = Math.min(gap, box.height * LASER_MAX_STRIP_RATIO);
    return horizontalLaser(box, (lowest + next) / 2 - size / 2, size);
  }
  const size = box.height * LASER_STRIP_RATIO;
  const bottom = box.y + box.height * (1 - LASER_BOTTOM_GAP_RATIO);
  return horizontalLaser(box, bottom - size, size);
}

/** Dikey stor lazeri: sağ kenarda kutu genişliğinin %18'i genişliğinde dikey şerit. */
function verticalLaser(box: Box): DrawOp[] {
  const size = box.width * LASER_VERTICAL_RATIO;
  if (size <= 0) return [];
  const left = box.x + box.width - size;
  const ops: DrawOp[] = [
    lineOp(left, box.y, left, box.y + box.height, 'laser', LASER_STROKE_DP),
    lineOp(box.x + box.width, box.y, box.x + box.width, box.y + box.height, 'laser', LASER_STROKE_DP),
  ];
  if (size < 1) return ops;
  const count = Math.floor(box.height / size + 1e-9);
  const start = box.y + (box.height - count * size) / 2;
  for (let i = 0; i < count; i += 1) ops.push(...cross(left, start + i * size, size));
  return ops;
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
/** Kancalı: üst köşelerde kutunun üstünden yukarı taşan kanca (5 noktalı polyline). */
export const PLISE_HOOK_HEIGHT_DP = 6;
export const PLISE_HOOK_WIDTH_DP = 1.5;
/** Portray: kutunun %12 içinde ikinci dikdörtgen. */
export const PLISE_PORTRAY_INSET_RATIO = 0.12;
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
      const top = box.y;
      const hook = (cx: number, dir: 1 | -1): DrawOp => ({
        op: 'polyline',
        points: [
          { x: cx, y: top },
          { x: cx, y: top - PLISE_HOOK_HEIGHT_DP },
          { x: cx + dir * 4, y: top - PLISE_HOOK_HEIGHT_DP },
          { x: cx + dir * 4, y: top - PLISE_HOOK_HEIGHT_DP / 2 },
          { x: cx + dir * 2, y: top - PLISE_HOOK_HEIGHT_DP / 2 },
        ],
        color: 'frame',
        width: PLISE_HOOK_WIDTH_DP,
      });
      return [hook(box.x + 4, 1), hook(right - 4, -1)];
    }
    case 'portray': {
      const dx = box.width * PLISE_PORTRAY_INSET_RATIO;
      const dy = box.height * PLISE_PORTRAY_INSET_RATIO;
      return [{ op: 'rect', x: box.x + dx, y: box.y + dy, width: box.width - 2 * dx, height: box.height - 2 * dy, stroke: 'frame', strokeWidth: PLISE_PORTRAY_WIDTH_DP }];
    }
  }
}

/**
 * Kutunun zemini ve kenarı (iki çizici ortak): plise açık zemin, tül storun tül bölmesi açık dolgu, stor bölmesi
 * dolgusuz (altındaki tül görünür), diğer mekanikler stor zemini. Anahtarlar `SKIA_COLORS` / `DOC_COLORS` anahtarıdır.
 */
export interface BoxBase {
  fill: 'pliseBase' | 'storFill' | 'plainFill' | null;
  border: 'pliseBorder' | 'storBorder';
}

export function boxBase(placement: Pick<LayerPlacement, 'type' | 'pairPart'>): BoxBase {
  if (placement.type === 'plise') return { fill: 'pliseBase', border: 'pliseBorder' };
  if (placement.type === 'tul_stor') return { fill: placement.pairPart === 'tul' ? 'plainFill' : null, border: 'storBorder' };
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
      if (options?.laser === true) ops.push(...verticalLaser(box));
      return [...ops, ...motorCylinder(box, body, drive)];
    }
    case 'jaluzi': {
      const options = placement.options as JaluziOptions | undefined;
      return [...(options?.ribbon === true ? ribbonLines(box) : []), ...motorCylinder(box, body, drive)];
    }
    case 'plise':
      return pliseDecoration(box, placement.options as PliseOptions | undefined, placement.pairPart);
    case 'tul_stor':
      return placement.pairPart === 'tul' ? verticalPattern(box) : storPattern(box);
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
  | { kind: 'strokes'; color: DetailColor; width: number; paths: Point[][] }
  | { kind: 'dots'; color: DetailColor; circles: { center: Point; radius: number }[] }
  | { kind: 'shape'; op: Extract<DrawOp, { op: 'rect' | 'circle' | 'ellipse' }> };

export function batchDrawOps(ops: readonly DrawOp[]): DrawBatch[] {
  const batches: DrawBatch[] = [];
  for (const op of ops) {
    const last = batches[batches.length - 1];
    if (op.op === 'line' || op.op === 'polyline') {
      const path = op.op === 'line' ? [op.p1, op.p2] : op.points;
      if (path.length < 2) continue;
      if (last?.kind === 'strokes' && last.color === op.color && last.width === op.width) last.paths.push(path);
      else batches.push({ kind: 'strokes', color: op.color, width: op.width, paths: [path] });
    } else if (op.op === 'circle' && op.fill !== undefined && op.stroke === undefined) {
      if (last?.kind === 'dots' && last.color === op.fill) last.circles.push({ center: op.center, radius: op.radius });
      else batches.push({ kind: 'dots', color: op.fill, circles: [{ center: op.center, radius: op.radius }] });
    } else {
      batches.push({ kind: 'shape', op });
    }
  }
  return batches;
}
