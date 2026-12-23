import { batchDrawOps, type DrawOp, type GradientStop } from '../drawing/layerDetails';
import { EXCLUDED_DASH_DP, EXCLUDED_GAP_DP } from '../drawing/patternGeometry';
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

/** FNV-1a: gradyan kimliği içeriğinden türer; iki pencere çakışmaz, çıktı her üretimde aynıdır. */
function contentId(content: string): string {
  let hash = 0x811c9dc5;
  for (let i = 0; i < content.length; i += 1) hash = Math.imul(hash ^ content.charCodeAt(i), 0x01000193) >>> 0;
  return `bn-${hash.toString(36)}`;
}

/** Gradyan tanımı (`objectBoundingBox`): yalnız yön ve duraklara bağlı. */
function gradientDef(direction: 'horizontal' | 'vertical', stops: readonly GradientStop[]): { id: string; def: string } {
  const axis = direction === 'horizontal' ? 'x1="0" y1="0" x2="1" y2="0"' : 'x1="0" y1="0" x2="0" y2="1"';
  const inner = stops
    .map((stop) => `<stop offset="${Math.round(stop.offset * 10000) / 10000}" stop-color="${stop.hex}"${stop.opacity === undefined ? '' : ` stop-opacity="${r(stop.opacity)}"`}/>`)
    .join('');
  const id = contentId(`${direction}${inner}`);
  return { id, def: `<defs><linearGradient id="${id}" ${axis}>${inner}</linearGradient></defs>` };
}

export function detailOpsSvg(ops: readonly DrawOp[], frame: DetailFrame): string {
  const { originX, originY, scale: s } = frame;
  const X = (x: number) => r(originX + x * s);
  const Y = (y: number) => r(originY + y * s);
  const L = (d: number) => r(d * s);
  const dashAttr = (dash: boolean | undefined) => (dash ? ` stroke-dasharray="${L(EXCLUDED_DASH_DP)} ${L(EXCLUDED_GAP_DP)}"` : '');
  const pathData = (points: readonly { x: number; y: number }[]) => points.map((p, i) => `${i === 0 ? 'M' : 'L'}${X(p.x)} ${Y(p.y)}`).join('');
  const defined = new Set<string>();
  return batchDrawOps(ops)
    .map((batch) => {
      if (batch.kind === 'strokes') {
        const d = batch.paths.map(pathData).join('');
        return `<path d="${d}" fill="none" stroke="${batch.hex ?? DOC_COLORS[batch.color]}" stroke-width="${L(batch.width)}"${opacityAttr(batch.opacity)}${dashAttr(batch.dash)}/>`;
      }
      if (batch.kind === 'polygons') {
        const d = batch.paths.map((points) => `${pathData(points)}Z`).join('');
        return `<path d="${d}" fill="${batch.hex}"${opacityAttr(batch.opacity)}/>`;
      }
      if (batch.kind === 'dots') {
        return batch.circles
          .map((c) => `<circle cx="${X(c.center.x)}" cy="${Y(c.center.y)}" r="${L(c.radius)}" fill="${DOC_COLORS[batch.color]}"/>`)
          .join('');
      }
      const op = batch.op;
      if (op.op === 'gradient') {
        const { id, def } = gradientDef(op.direction, op.stops);
        const defs = defined.has(id) ? '' : def;
        defined.add(id);
        const radius = op.radius === undefined ? '' : ` rx="${L(op.radius)}"`;
        return `${defs}<rect x="${X(op.x)}" y="${Y(op.y)}" width="${L(op.width)}" height="${L(op.height)}"${radius} fill="url(#${id})"/>`;
      }
      if (op.op === 'rect') {
        const fill = op.hex ?? (op.fill === undefined ? 'none' : DOC_COLORS[op.fill]);
        const stroke = op.stroke === undefined ? '' : ` stroke="${DOC_COLORS[op.stroke]}" stroke-width="${L(op.strokeWidth ?? 1)}"`;
        const radius = op.radius === undefined ? '' : ` rx="${L(op.radius)}"`;
        return `<rect x="${X(op.x)}" y="${Y(op.y)}" width="${L(op.width)}" height="${L(op.height)}"${radius} fill="${fill}"${stroke}${opacityAttr(op.opacity)}${dashAttr(op.dash)}/>`;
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
