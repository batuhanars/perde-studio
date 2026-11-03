import type { DikeyStorOptions } from '../domain/productOptions';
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
  void body;
  const box = boxOf(placement);
  switch (placement.type) {
    case 'stor':
      return storPattern(box);
    case 'zebra':
      return zebraBands(box);
    case 'dikey_stor': {
      const opening = (placement.options as DikeyStorOptions | undefined)?.opening ?? null;
      const ops = verticalPattern(box);
      if (opening === 'center') ops.push(lineOp(box.x + box.width / 2, box.y, box.x + box.width / 2, box.y + box.height, 'frame', BOX_STROKE_DP));
      return ops;
    }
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
