import { formatMeasurement, segmentLetter, totalWidth } from '../domain/measurement';
import type { CurtainSide, Measurement, Window } from '../domain/types';
import { DOC_COLORS } from '../documents/documentColors';
import { escapeHtml } from '../documents/escapeHtml';
import { type LayerSvgFrame, layerChainSvg, layerLabelSvg, layerShapeSvg } from '../documents/sketchLayersSvg';
import { chainObstacles } from './labelPlacement';
import { labelRegionPlacement } from './layerDetails';
import { layerCanvasNames, layerCanvasShortName } from './layerNames';
import { NOTE_MARKER_HIT_DP, NOTE_MARKER_VISIBLE_DP, productNoteMarkerCenter, segmentNoteMarkerCenter } from './noteMarkerGeometry';
import { layerDrawList } from './patternGeometry';
import { type BodyRect, productCanvasLabel, productCanvasMeasure, productLayerPlacements } from './productLayerGeometry';
import { edgeStubWalls } from './windowOutlineGeometry';
import {
  CHIP_MIN_OUTER_WIDTH,
  chipMinWidth,
  EDGE_STUB_HEIGHT,
  HEIGHT_COLUMN_WIDTH,
  HEIGHT_EDGE_GAP,
  HEIGHT_RULER_GAP,
  HEIGHT_RULER_WIDTH,
  LETTER_ROW_HEIGHT,
  NUMBER_ROW_HEIGHT,
  OUTLINE_STROKE,
  segmentDrawWeights,
  segmentDrawWidths,
  SLOT_DP,
  TOTAL_ROW_HEIGHT,
  windowFrameHeight,
  windowWidthUnits,
} from './windowWidth';

/**
 * Panelin ölçü tuvali için pencere çizimi (Web D6): tablet `WindowFrame`inin SVG karşılığı. Birim dp (tabletle aynı),
 * `viewBox` = pencere çerçevesi (`windowWidthUnits` × taban, `windowFrameHeight`). Geometri tabletin saf fonksiyonlarından
 * gelir (`windowWidth`, `productLayerGeometry`, `windowOutlineGeometry`, `noteMarkerGeometry`); burada ikinci hesap yok,
 * yalnız RN/Skia katmanlarının SVG'ye çevirisi var. PDF çizimi (`windowSketchSvg`) bundan bağımsızdır.
 *
 * Etkileşim öznitelikleri: ölçü kutuları `data-bubble` + `data-segment-id` / `data-height`, not işaretleri `data-note`.
 */

/** Çip boyutları (tablet `MeasurementChip`: `minHeight` = `TOUCH.rowMin`, köşe 8, dolu kenar 1, boş kenar 2, vurgu şeridi 3). */
const CHIP_HEIGHT = 44;
const CHIP_RADIUS = 8;
const CHIP_ACCENT_THICKNESS = 3;
const CHIP_RING = 2;
const RING_GAP = 2;
/** Çip renkleri: `mobile/src/theme/chipColors.ts` ile BİREBİR (token'lar `tailwind.config.js`'te). */
const CHIP_COLORS = { border: '#D0DADB', accent: '#8B98A7', emptyBorder: '#E79B23' } as const;
const COLORS = {
  primary: '#16304E',
  textSecondary: '#3A4C4D',
  ruler: '#B9C4C5',
  eksikBg: '#FDF0DA',
  eksikText: '#C97708',
} as const;
const FONT_NUM = "'Barlow Semi Condensed', 'Barlow', sans-serif";
const FONT_TEXT = "'Barlow', sans-serif";
const LETTER_FONT = 12;
const TOTAL_FONT = 25;
const NOTE_FONT = 14;

export type ScreenMeasureTarget = { kind: 'width'; segmentId: string } | { kind: 'height'; side: CurtainSide };

export interface WindowScreenOptions {
  /** Taban kutu genişliği (dp); panelde `REFERENCE_WINDOW_BOX_DP`. */
  baseBoxDp: number;
  /** Jaluzi kurdele aralığı (Ayarlar), yalnız çizimi etkiler. */
  ribbonSpacingCm: number | null;
  /** Düzenlenen/seçili ölçü kutusu (tabletteki `selected` halkası). */
  selected?: ScreenMeasureTarget | null;
}

export interface WindowScreenSketch {
  svg: string;
  width: number;
  height: number;
}

function r(value: number): number {
  return Math.round(value * 100) / 100;
}

function text(x: number, y: number, content: string, attrs: { size: number; weight: number; fill: string; family?: string; extra?: string }): string {
  return (
    `<text x="${r(x)}" y="${r(y)}" font-family="${attrs.family ?? FONT_NUM}" font-size="${attrs.size}" font-weight="${attrs.weight}" ` +
    `fill="${attrs.fill}" text-anchor="middle"${attrs.extra ?? ''}>${escapeHtml(content)}</text>`
  );
}

/** Tablet `MeasurementChip`: dolu = beyaz zemin + soğuk kenar + vurgu şeridi; boş = kehribar zemin, 2px kehribar kenar, `?`. */
function chipSvg(
  value: Measurement,
  cx: number,
  cy: number,
  size: 'lg' | 'md',
  accent: 'bottom' | 'left',
  selected: boolean
): string {
  const label = formatMeasurement(value);
  const w = chipMinWidth(label, size);
  const x = cx - w / 2;
  const y = cy - CHIP_HEIGHT / 2;
  const font = size === 'lg' ? 28 : 22;
  let body: string;
  if (value === null) {
    body =
      `<rect x="${r(x + 1)}" y="${r(y + 1)}" width="${w - 2}" height="${CHIP_HEIGHT - 2}" rx="${CHIP_RADIUS - 1}" fill="${COLORS.eksikBg}" stroke="${CHIP_COLORS.emptyBorder}" stroke-width="2"/>` +
      text(cx, cy + font * 0.35, label, { size: font, weight: 700, fill: COLORS.eksikText });
  } else {
    const clipId = `chip-${Math.round(cx)}-${Math.round(cy)}-${accent}`;
    const strip =
      accent === 'bottom'
        ? `<rect x="${r(x)}" y="${r(y + CHIP_HEIGHT - CHIP_ACCENT_THICKNESS)}" width="${w}" height="${CHIP_ACCENT_THICKNESS}"/>`
        : `<rect x="${r(x)}" y="${r(y)}" width="${CHIP_ACCENT_THICKNESS}" height="${CHIP_HEIGHT}"/>`;
    body =
      `<rect x="${r(x)}" y="${r(y)}" width="${w}" height="${CHIP_HEIGHT}" rx="${CHIP_RADIUS}" fill="#FFFFFF" stroke="${CHIP_COLORS.border}" stroke-width="1"/>` +
      `<clipPath id="${clipId}"><rect x="${r(x)}" y="${r(y)}" width="${w}" height="${CHIP_HEIGHT}" rx="${CHIP_RADIUS}"/></clipPath>` +
      `<g clip-path="url(#${clipId})" fill="${CHIP_COLORS.accent}">${strip}</g>` +
      text(cx + (accent === 'left' ? CHIP_ACCENT_THICKNESS / 2 : 0), cy + font * 0.35 - (accent === 'bottom' ? 1 : 0), label, { size: font, weight: 600, fill: DOC_COLORS.text });
  }
  const ring = selected
    ? `<rect x="${r(x - RING_GAP)}" y="${r(y - RING_GAP)}" width="${w + 2 * RING_GAP}" height="${CHIP_HEIGHT + 2 * RING_GAP}" rx="${CHIP_RADIUS + RING_GAP}" fill="none" stroke="${COLORS.primary}" stroke-width="${CHIP_RING}"/>`
    : '';
  return body + ring;
}

function noteMarkerSvg(center: { cx: number; cy: number }, attrs: string): string {
  const radius = NOTE_MARKER_VISIBLE_DP / 2;
  return (
    `<g ${attrs} data-note-marker="1">` +
    `<circle cx="${r(center.cx)}" cy="${r(center.cy)}" r="${radius}" fill="${COLORS.primary}"/>` +
    text(center.cx, center.cy + NOTE_FONT * 0.35, '!', { size: NOTE_FONT, weight: 700, fill: '#FFFFFF', family: FONT_TEXT }) +
    `</g>`
  );
}

/** Yükseklik sütunu: cetvel çizgisi gövdeye bakan yanda, çip gövde boyunca ortalı (tablet `HeightColumn`). */
function heightColumnSvg(side: CurtainSide, value: Measurement, bodyTop: number, bodyHeight: number, x0: number, selected: boolean): string {
  const cy = bodyTop + bodyHeight / 2;
  const chipOuterCx = side === 'left' ? x0 + CHIP_MIN_OUTER_WIDTH / 2 : x0 + HEIGHT_EDGE_GAP + HEIGHT_RULER_WIDTH + HEIGHT_RULER_GAP + CHIP_MIN_OUTER_WIDTH / 2;
  const rulerX = side === 'left' ? x0 + CHIP_MIN_OUTER_WIDTH + HEIGHT_RULER_GAP + HEIGHT_RULER_WIDTH / 2 : x0 + HEIGHT_EDGE_GAP + HEIGHT_RULER_WIDTH / 2;
  const ruler = `<line x1="${r(rulerX)}" y1="${r(bodyTop)}" x2="${r(rulerX)}" y2="${r(bodyTop + bodyHeight)}" stroke="${COLORS.ruler}" stroke-width="${HEIGHT_RULER_WIDTH}"/>`;
  return `${ruler}<g data-height="${side}" data-bubble="height">${chipSvg(value, chipOuterCx, cy, 'md', 'left', selected)}</g>`;
}

/** Pencere çerçevesinin SVG'si. Parçasız pencere patlamaz: boş gövde + `(?)`. */
export function windowScreenSvg(win: Window, options: WindowScreenOptions): WindowScreenSketch {
  const { baseBoxDp, ribbonSpacingCm } = options;
  const selected = options.selected ?? null;
  const frameWidth = baseBoxDp * windowWidthUnits(win, baseBoxDp);
  const frameHeight = windowFrameHeight(win, baseBoxDp);
  const drawWidth = Math.max(frameWidth - 2 * HEIGHT_COLUMN_WIDTH, 0);
  const canvasHeight = frameHeight - TOTAL_ROW_HEIGHT;

  // Parça aralıkları (çizim alanında): tablet `WindowFrame` ile aynı.
  const ranges: Array<{ left: number; width: number }> = [];
  let cumulative = 0;
  for (const width of segmentDrawWidths(segmentDrawWeights(win.widthSegments), drawWidth, SLOT_DP)) {
    ranges.push({ left: cumulative, width });
    cumulative += width;
  }
  const stubTop = LETTER_ROW_HEIGHT + NUMBER_ROW_HEIGHT + OUTLINE_STROKE / 2;
  const bodyTop = LETTER_ROW_HEIGHT + NUMBER_ROW_HEIGHT + EDGE_STUB_HEIGHT;
  const bodyBottom = Math.max(canvasHeight - OUTLINE_STROKE / 2, bodyTop);
  const bodyHeight = bodyBottom - bodyTop;
  const bodyLeft = OUTLINE_STROKE / 2;
  const bodyRight = Math.max(drawWidth - OUTLINE_STROKE / 2, bodyLeft);
  const boundaries = ranges.length === 0 ? [] : [bodyLeft, ...ranges.slice(1).map((range) => range.left), bodyRight];
  const body: BodyRect = { left: bodyLeft, top: bodyTop, right: bodyRight, bottom: bodyBottom };

  const placements = productLayerPlacements(win.productLayers, win.widthSegments, ranges, body, totalWidth(win.widthSegments), {
    leftHeight: win.leftHeight,
    rightHeight: win.rightHeight,
  }, ribbonSpacingCm);
  const baseNames = layerCanvasNames(win.productLayers);
  const names = new Map(win.productLayers.map((layer, index) => [layer.id, `${baseNames[index]}${layer.included ? '' : ' · Dahil değil'}`] as const));
  const labelPlacements = placements.map(labelRegionPlacement);
  const labels = new Map(
    labelPlacements.map((placement) => {
      const layer = win.productLayers.find((candidate) => candidate.id === placement.id);
      const measure = layer === undefined ? null : productCanvasMeasure(layer, win);
      const short = layer === undefined ? null : layerCanvasShortName(layer);
      const shortName = short === null || layer === undefined ? undefined : `${short}${layer.included ? '' : ' · Dahil değil'}`;
      return [placement.id, productCanvasLabel(placement, names.get(placement.id) ?? '', measure, { shortName })] as const;
    })
  );
  const chains = chainObstacles(placements, body);

  const frame: LayerSvgFrame = { originX: HEIGHT_COLUMN_WIDTH, originY: TOTAL_ROW_HEIGHT, scale: 1, bodyBottom: body.bottom, body, fontFamily: FONT_TEXT, layerIds: true };
  const ox = HEIGHT_COLUMN_WIDTH;
  const oy = TOTAL_ROW_HEIGHT;
  const parts: string[] = [];

  // Toplam genişlik: çizim alanının üstünde ortalı, parantez içinde.
  const total = totalWidth(win.widthSegments);
  parts.push(
    text(ox + drawWidth / 2, TOTAL_FONT * 0.85, `(${formatMeasurement(total)})`, {
      size: TOTAL_FONT,
      weight: 700,
      fill: total === null ? COLORS.eksikText : COLORS.primary,
      extra: ' data-total="1"',
    })
  );

  // Duvar dolgusu en altta; sonra katmanlar; sonra hat; sonra etiketler.
  win.widthSegments.forEach((segment, index) => {
    if (segment.kind !== 'wall') return;
    const left = boundaries[index];
    const right = boundaries[index + 1];
    if (left === undefined || right === undefined || right <= left) return;
    parts.push(`<rect data-kind="wall" x="${r(ox + left)}" y="${r(oy + body.top)}" width="${r(right - left)}" height="${r(body.bottom - body.top)}" fill="${DOC_COLORS.wallFill}"/>`);
  });
  for (const item of layerDrawList(placements, body)) {
    parts.push(item.kind === 'chain' ? layerChainSvg(item.placement, frame) : layerShapeSvg(item.placement, frame));
  }
  const stubs = edgeStubWalls(boundaries, 2, OUTLINE_STROKE)
    .map((stub) => `M${r(ox + stub.left)} ${r(oy + body.top)}V${r(oy + stubTop)}H${r(ox + stub.right)}V${r(oy + body.top)}`)
    .join('');
  parts.push(
    `<path d="M${r(ox + body.left)} ${r(oy + body.top)}V${r(oy + body.bottom)}H${r(ox + body.right)}V${r(oy + body.top)}${stubs}" fill="none" stroke="${DOC_COLORS.frame}" stroke-width="${OUTLINE_STROKE}" stroke-linejoin="miter"/>`
  );
  for (const placement of labelPlacements) {
    const label = labels.get(placement.id);
    if (label !== undefined) parts.push(layerLabelSvg(placement, label, frame, chains));
  }

  // Parça harfleri ve genişlik çipleri.
  const chipCy = oy + LETTER_ROW_HEIGHT + 4 + (NUMBER_ROW_HEIGHT - 8) / 2;
  win.widthSegments.forEach((segment, index) => {
    const range = ranges[index];
    const cx = ox + range.left + range.width / 2;
    parts.push(text(cx, oy + LETTER_ROW_HEIGHT - 4, segmentLetter(segment), { size: LETTER_FONT, weight: 700, fill: COLORS.textSecondary, family: FONT_TEXT, extra: ' letter-spacing="0.1em"' }));
    const isSelected = selected?.kind === 'width' && selected.segmentId === segment.id;
    parts.push(`<g data-segment-id="${escapeHtml(segment.id)}" data-bubble="width">${chipSvg(segment.width, cx, chipCy, 'lg', 'bottom', isSelected)}</g>`);
  });

  // Yükseklik sütunları.
  parts.push(heightColumnSvg('left', win.leftHeight, oy + bodyTop, bodyHeight, 0, selected?.kind === 'height' && selected.side === 'left'));
  parts.push(heightColumnSvg('right', win.rightHeight, oy + bodyTop, bodyHeight, ox + drawWidth, selected?.kind === 'height' && selected.side === 'right'));

  // Not işaretleri en üstte (§3h): parça = çipin sağında; ürün = şeklin içinde; pencere = sağ üst köşe.
  win.widthSegments.forEach((segment, index) => {
    if (segment.note === null) return;
    const range = ranges[index];
    const center = segmentNoteMarkerCenter({ cx: range.left + range.width / 2, cy: chipCy - oy }, formatMeasurement(segment.width));
    parts.push(noteMarkerSvg({ cx: ox + center.cx, cy: oy + center.cy }, `data-note="segment" data-segment-id="${escapeHtml(segment.id)}"`));
  });
  for (const placement of labelPlacements) {
    const layer = win.productLayers.find((candidate) => candidate.id === placement.id);
    if (layer === undefined || layer.note === null) continue;
    const label = labels.get(placement.id);
    const center = productNoteMarkerCenter(placement, label?.text ?? '', { chains, body }, label?.stacked === true ? 2 : 1, label?.vertical === true);
    parts.push(noteMarkerSvg({ cx: ox + center.cx, cy: oy + center.cy }, `data-note="product" data-layer-id="${escapeHtml(placement.id)}"`));
  }
  if (win.note !== null) {
    parts.push(noteMarkerSvg({ cx: frameWidth - NOTE_MARKER_HIT_DP / 2 - 2, cy: NOTE_MARKER_HIT_DP / 2 + 2 }, 'data-note="window"'));
  }

  return {
    svg: `<svg viewBox="0 0 ${r(frameWidth)} ${r(frameHeight)}" width="100%" height="100%" role="img" overflow="visible">${parts.join('')}</svg>`,
    width: frameWidth,
    height: frameHeight,
  };
}
