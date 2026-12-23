import { batchDrawOps, type DrawOp } from '../drawing/layerDetails';
import { DOC_COLORS } from './documentColors';

/**
 * Katman detaylarının SVG çevirisi (Teslim Revize M1): tuvaldeki Skia çevirisinin (`DetailOps`)
 * karşılığı. Şekil bilgisi YOK; `layerDetailOps`in `DrawOp` listesini dp -> viewBox birimine
 * (`scale`) çevirip SVG dizgesi yapar. Boş liste boş dizge verir.
 */
export interface DetailFrame {
  originX: number;
  originY: number;
  scale: number;
}

function r(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Opaklık verilmeyen işlemde öznitelik yazılmaz: çıktı eskisiyle aynı kalır. */
const opacityAttr = (opacity: number | undefined): string => (opacity === undefined ? '' : ` opacity="${r(opacity)}"`);

export function detailOpsSvg(ops: readonly DrawOp[], frame: DetailFrame): string {
  const { originX, originY, scale: s } = frame;
  const X = (x: number) => r(originX + x * s);
  const Y = (y: number) => r(originY + y * s);
  const L = (d: number) => r(d * s);
  return batchDrawOps(ops)
    .map((batch) => {
      if (batch.kind === 'strokes') {
        const d = batch.paths.map((points) => points.map((p, i) => `${i === 0 ? 'M' : 'L'}${X(p.x)} ${Y(p.y)}`).join('')).join('');
        return `<path d="${d}" fill="none" stroke="${batch.hex ?? DOC_COLORS[batch.color]}" stroke-width="${L(batch.width)}"${opacityAttr(batch.opacity)}/>`;
      }
      if (batch.kind === 'dots') {
        return batch.circles
          .map((c) => `<circle cx="${X(c.center.x)}" cy="${Y(c.center.y)}" r="${L(c.radius)}" fill="${DOC_COLORS[batch.color]}"/>`)
          .join('');
      }
      const op = batch.op;
      if (op.op === 'rect') {
        const fill = op.fill === undefined ? 'none' : DOC_COLORS[op.fill];
        const stroke = op.stroke === undefined ? '' : ` stroke="${DOC_COLORS[op.stroke]}" stroke-width="${L(op.strokeWidth ?? 1)}"`;
        const radius = op.radius === undefined ? '' : ` rx="${L(op.radius)}"`;
        return `<rect x="${X(op.x)}" y="${Y(op.y)}" width="${L(op.width)}" height="${L(op.height)}"${radius} fill="${fill}"${stroke}${opacityAttr(op.opacity)}/>`;
      }
      if (op.op === 'circle') {
        const fill = op.fill === undefined ? 'none' : DOC_COLORS[op.fill];
        const stroke = op.stroke === undefined ? '' : ` stroke="${DOC_COLORS[op.stroke]}" stroke-width="${L(op.strokeWidth ?? 1)}"`;
        return `<circle cx="${X(op.center.x)}" cy="${Y(op.center.y)}" r="${L(op.radius)}" fill="${fill}"${stroke}/>`;
      }
      return `<ellipse cx="${X(op.center.x)}" cy="${Y(op.center.y)}" rx="${L(op.rx)}" ry="${L(op.ry)}" fill="none" stroke="${DOC_COLORS[op.stroke]}" stroke-width="${L(op.strokeWidth)}"/>`;
    })
    .join('');
}
