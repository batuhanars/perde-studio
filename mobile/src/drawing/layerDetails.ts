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

/**
 * Katman için çizilecek detay işlemleri, çizim sırasıyla (alttan üste). Placement `options` ve
 * `pairPart` taşır (`productLayerPlacements`); `body` gövdenin dp dikdörtgeni.
 */
export function layerDetailOps(placement: LayerPlacement, body: BodyRect): DrawOp[] {
  void placement;
  void body;
  return [];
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
