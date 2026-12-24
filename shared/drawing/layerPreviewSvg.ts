import { DOC_COLORS } from '../documents/documentColors';
import { type LayerSvgFrame, layerChainSvg, layerShapeSvg } from '../documents/sketchLayersSvg';
import { type LayerPreview, PREVIEW_FRAME_STROKE_DP } from './layerPreview';
import { layerDrawList } from './patternGeometry';

/**
 * Perde önizlemesinin SVG karşılığı (panel, Teslim BR): tabletin `LayerPreviewCanvas`ı ile aynı `LayerPreview`dan çizer.
 * `idPrefix` zorunlu: aynı perde tuvalde de çizili olduğundan kırpma kimlikleri sayfada çakışmamalı.
 */
export function layerPreviewSvg(preview: LayerPreview, area: { width: number; height: number }, idPrefix: string): string {
  const { body, framed } = preview;
  const frame: LayerSvgFrame = { originX: 0, originY: 0, scale: 1, bodyBottom: body.bottom, body, fontFamily: "'Barlow', sans-serif" };
  // Rustik uzunluk etiketi önizlemede yazılmaz (tablette de yok): yalnız çubuk ve başlıklar.
  const placements = preview.placements.map((placement) => ({ ...placement, id: `${idPrefix}-${placement.id}` }));
  const shapes = layerDrawList(placements, body)
    .map((item) => (item.kind === 'chain' ? layerChainSvg(item.placement, frame) : layerShapeSvg(item.placement, { ...frame, rustikLabels: false })))
    .join('');
  const outline = framed
    ? `<rect x="${body.left}" y="${body.top}" width="${body.right - body.left}" height="${body.bottom - body.top}" fill="none" stroke="${DOC_COLORS.frame}" stroke-width="${PREVIEW_FRAME_STROKE_DP}"/>`
    : '';
  return `<svg viewBox="0 0 ${area.width} ${area.height}" width="100%" height="100%" aria-hidden="true">${shapes}${outline}</svg>`;
}
