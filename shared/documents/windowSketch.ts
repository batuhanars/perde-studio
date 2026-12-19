import type { DocMeasure, WindowSketch } from '../domain/document';
import { chainObstacles, panelLabelSpot } from '../drawing/labelPlacement';
import { labelRegionPlacement } from '../drawing/layerDetails';
import { layerDrawList } from '../drawing/patternGeometry';
import { layerCanvasShortName } from '../drawing/layerNames';
import { LABEL_HEIGHT_DP, labelLength, PDF_MEASURE_SCALE, productCanvasLabel } from '../drawing/productLayerGeometry';
import { SKETCH_SCALE, type SketchPieceRange, sketchLayout } from '../drawing/sketchLayout';
import { escapeHtml } from './escapeHtml';
import { DOC_COLORS } from './documentColors';
import { type LayerSvgFrame, layerChainSvg, layerLabelSvg, layerShapeSvg } from './sketchLayersSvg';

/**
 * Pencere çizimi (PDF Belge B-e): `WindowSketch` modelinden satır içi SVG
 * dizgesi. Skia DEĞİL; ölçüler `viewBox` içinde, belgedeki genişliği CSS
 * oranıyla verilir. Parça oranları `segmentDisplayWeights`ten gelir (modelde
 * `weight`), burada ikinci bir ağırlık hesabı yok.
 */

const SIDE = 26;
const BODY_W = 132;
const GAP = 1;
const TICK = 5;
const BODY_H = 120;
const BOX_STROKE = 1;
/** Cam kutusunun gövde kenarından içeri payı (üstte ve altta) ve panel etiketine uzak durma payı (viewBox birimi). */
const GLASS_INSET = 12;
const GLASS_LABEL_GAP = 2;
/** Kehribar `?` kutusunun oranları (`missingBox`): genişlik 1,5x, yükseklik 1,35x yazı boyu. */
const BOX_H_RATIO = 1.35;
const BOX_TEXT_LIFT = 0.36;
/** Üst ölçü satırı: ölçü yazısı ⊓ çizgisinin `LABEL_BASE_GAP` üstünde, boyu `LABEL_FONT`. */
const LABEL_FONT = 11;
const LABEL_BASE_GAP = 5;
/** Alt "Toplam" satırı: yazı gövde altından `TOTAL_BASELINE` aşağıda, kutu merkezi `TOTAL_BOX_LIFT` yukarıda. */
const TOTAL_FONT = 12;
const TOTAL_BASELINE = 13;
const TOTAL_BOX_FONT = 11;
const TOTAL_BOX_LIFT = 4.3;
/**
 * Üst ve alt bölüm yükseklikleri kutu ölçüsünden ve çizgi payından TÜRER (Rozet
 * Rail R2): sabit sayı yazılırsa kutunun 1px kenar çizgisinin yarısı `viewBox`
 * dışına taşıp kırpılıyordu.
 */
const LABEL_H = Math.ceil(LABEL_BASE_GAP + BOX_TEXT_LIFT * LABEL_FONT + (BOX_H_RATIO * LABEL_FONT) / 2 + BOX_STROKE / 2);
const TOTAL_H = Math.ceil(
  Math.max(
    TOTAL_BASELINE - TOTAL_BOX_LIFT + (BOX_H_RATIO * TOTAL_BOX_FONT) / 2 + BOX_STROKE / 2,
    TOTAL_BASELINE + TOTAL_FONT * 0.25
  )
);
const BODY_TOP = LABEL_H + TICK;
const VIEW_W = SIDE * 2 + BODY_W;
const FONT_NUM = "'Barlow Semi Condensed', 'Barlow', sans-serif";
const FONT_TEXT = "'Barlow', sans-serif";

function text(
  x: number,
  y: number,
  content: string,
  attrs: { size: number; weight: number; fill: string; anchor?: 'start' | 'middle' | 'end'; family?: string; extra?: string }
): string {
  return (
    `<text x="${x}" y="${y}" font-family="${attrs.family ?? FONT_NUM}" font-size="${attrs.size}" ` +
    `font-weight="${attrs.weight}" fill="${attrs.fill}" text-anchor="${attrs.anchor ?? 'middle'}"${attrs.extra ?? ''}>${escapeHtml(content)}</text>`
  );
}

/** Kehribar `?` kutusu: merkez (cx, cy), metin ve kutu. */
function missingBox(cx: number, cy: number, size = 12): string {
  const w = size * 1.5;
  const h = size * BOX_H_RATIO;
  return (
    `<rect x="${cx - w / 2}" y="${cy - h / 2}" width="${w}" height="${h}" rx="3" fill="${DOC_COLORS.amberBg}" stroke="${DOC_COLORS.amberBorder}" stroke-width="${BOX_STROKE}"/>` +
    text(cx, cy + size * BOX_TEXT_LIFT, '?', { size, weight: 700, fill: DOC_COLORS.amberText })
  );
}

function measureText(measure: DocMeasure, cx: number, baseline: number, size: number): string {
  return measure.missing
    ? missingBox(cx, baseline - size * BOX_TEXT_LIFT, size)
    : text(cx, baseline, measure.text, { size, weight: 600, fill: DOC_COLORS.text });
}

/** Yan yükseklik etiketi: dolu değer dikey yazı (döndürme), boş değer kehribar kutu. */
function sideHeight(measure: DocMeasure, cx: number, bodyH: number): string {
  const cy = BODY_TOP + bodyH / 2;
  if (measure.missing) return missingBox(cx, cy, 12);
  return text(0, 0, measure.text, {
    size: 12,
    weight: 600,
    fill: DOC_COLORS.text,
    extra: ` transform="translate(${cx + 4} ${cy}) rotate(-90)"`,
  });
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Çizim görünümü (Web D5): `document` (varsayılan) PDF çıktısıdır, bayt bayt sabit kalır; `screen` panelin ölçü
 * tuvali içindir: tablet tuvali gibi cam boş ⊓, duvar parçaları dolu çizilir ve etkileşim için görünmez kimlik öznitelikleri
 * (`data-segment-id`, `data-height`) taşır.
 */
export type SketchVariant = 'document' | 'screen';

export interface WindowSketchOptions {
  variant?: SketchVariant;
}

/** Ekran görünümünde bir ölçü baloncuğunu kimlik özniteliğiyle sarar; belge görünümünde olduğu gibi bırakır. */
function bubble(screen: boolean, attrs: string, content: string): string {
  return screen ? `<g ${attrs}>${content}</g>` : content;
}

/** Pencere çizimi SVG dizgesi. Parçasız pencere patlamaz: boş gövde + "Toplam ? cm". */
export function windowSketchSvg(sketch: WindowSketch, options: WindowSketchOptions = {}): string {
  const screen = options.variant === 'screen';
  const parts: string[] = [];
  const pieces = sketch.pieces;
  const usable = BODY_W - GAP * Math.max(pieces.length - 1, 0);
  const weightSum = pieces.reduce((sum, piece) => sum + piece.weight, 0);

  // Parça aralıkları (gövde-yerel, viewBox birimi): yerleşim de ⊓ işaretleri de bunu okur.
  const ranges: (SketchPieceRange & { weight: number })[] = [];
  let cursor = 0;
  for (const piece of pieces) {
    const width = weightSum > 0 ? (usable * piece.weight) / weightSum : usable / pieces.length;
    ranges.push({ id: piece.id, kind: piece.kind, left: cursor, width, weight: piece.weight });
    cursor += width + GAP;
  }

  // Katman yerleşimi tuvaldeki kuralla; gövde yüksekliği mekanik satır sayısıyla uzar (C-f).
  const layout = sketchLayout(sketch.layers, ranges, sketch.totalCm, BODY_W, BODY_H, {
    leftHeight: sketch.leftHeightCm ?? null,
    rightHeight: sketch.rightHeightCm ?? null,
  }, sketch.ribbonSpacingCm ?? null);
  const bodyH = BODY_H * layout.heightFactor;
  const bodyBottom = BODY_TOP + bodyH;
  const viewH = LABEL_H + TICK + bodyH + TOTAL_H;
  const frame: LayerSvgFrame = { originX: SIDE, originY: BODY_TOP, scale: SKETCH_SCALE, bodyBottom: layout.body.bottom, body: layout.body, fontFamily: FONT_TEXT };

  // Gövde: üstü açık dikdörtgen (üst kenarı parçaların ⊓ işaretleri çizer).
  parts.push(
    `<path d="M${SIDE} ${BODY_TOP} V${round(bodyBottom)} H${SIDE + BODY_W} V${BODY_TOP}" fill="${DOC_COLORS.sketchBody}" stroke="${DOC_COLORS.text}" stroke-width="1.5"/>`
  );
  // Etiketler önce hesaplanır: cam kutusunun alt çizgisi panel (tül, güneşlik, duvar kağıdı, fon) etiketinin içinden
  // geçmesin (Revize AA/9). Tuvalde cam kutusu yok; yalnız PDF'te var.
  const chains = chainObstacles(layout.placements, layout.body);
  const byId = new Map(sketch.layers.map((layer) => [layer.id, layer] as const));
  const labels = layout.placements.map(labelRegionPlacement).flatMap((placement) => {
    const layer = byId.get(placement.id);
    if (layer === undefined) return [];
    const label = productCanvasLabel(placement, layer.name, layer.measure, { shrunkMeasureScale: PDF_MEASURE_SCALE, shortName: layerCanvasShortName(layer) ?? undefined });
    return [{ placement, label }];
  });
  const glassTop = BODY_TOP + GLASS_INSET;
  let glassBottom = bodyBottom - GLASS_INSET;
  for (const { placement, label } of labels) {
    if (placement.shape !== 'panel' || placement.type === 'rustik' || label.name === '') continue;
    const lines = label.stacked === true && label.measure !== null ? 2 : 1;
    const spot = panelLabelSpot(placement, labelLength(label.text), chains, { bottom: layout.body.bottom }, lines);
    const labelTop = BODY_TOP + spot.top * SKETCH_SCALE;
    const labelBottom = labelTop + LABEL_HEIGHT_DP * lines * SKETCH_SCALE;
    // Çizgi etiketin dikey aralığına (pay dahil) giriyorsa cam kutusu etiketin üstünde biter.
    if (glassBottom > labelTop - GLASS_LABEL_GAP && glassBottom < labelBottom + GLASS_LABEL_GAP) glassBottom = labelTop - GLASS_LABEL_GAP;
  }
  const glassHeight = Math.max(glassBottom - glassTop, 2);
  for (const range of ranges) {
    const x = SIDE + range.left;
    if (screen) {
      // Ekran görünümü tablet tuvalinin kuralı: cam boş ⊓ kalır, duvar parçaları gövdenin üstünden altına dolu (`WallFills`).
      if (range.kind === 'wall') {
        parts.push(
          `<rect data-kind="wall" x="${round(x)}" y="${BODY_TOP}" width="${round(range.width)}" height="${round(bodyBottom - BODY_TOP)}" fill="${DOC_COLORS.wallFill}"/>`
        );
      }
      continue;
    }
    if (range.kind !== 'glass') continue;
    parts.push(
      `<rect data-kind="glass" x="${round(x + 4)}" y="${glassTop}" width="${round(Math.max(range.width - 8, 2))}" height="${round(glassHeight)}" fill="${DOC_COLORS.glassFill}" stroke="${DOC_COLORS.accent}" stroke-width="1.5"/>`
    );
  }

  // Katmanlar tuvaldeki sırayla (güneşlik -> tül -> mekanikler -> fon -> zincirler -> rustik), sonra etiketleri.
  // PDF'te etiket yalnız ad (C4-g); ölçü tuvalde kalır.
  for (const item of layerDrawList(layout.placements, layout.body)) {
    if (item.kind === 'chain') parts.push(layerChainSvg(item.placement, frame));
    else parts.push(layerShapeSvg(item.placement, frame));
  }
  for (const { placement, label } of labels) parts.push(layerLabelSvg(placement, label, frame, chains));

  // ⊓ işareti ve üstünde ölçü.
  for (const range of ranges) {
    const x = SIDE + range.left;
    const cx = x + range.width / 2;
    const small = range.width < 28;
    const piece = pieces[ranges.indexOf(range)];
    const segmentAttr = screen ? ` data-segment-id="${escapeHtml(piece.id)}"` : '';
    parts.push(
      `<path data-piece="${range.kind}"${segmentAttr} d="M${round(x)} ${BODY_TOP} V${LABEL_H} H${round(x + range.width)} V${BODY_TOP}" fill="none" stroke="${DOC_COLORS.text}" stroke-width="1.5"/>`
    );
    parts.push(
      bubble(screen, `data-segment-id="${escapeHtml(piece.id)}" data-bubble="width"`, measureText(piece.width, round(cx), LABEL_H - LABEL_BASE_GAP, small ? 9 : LABEL_FONT))
    );
  }

  parts.push(bubble(screen, 'data-height="left" data-bubble="height"', sideHeight(sketch.leftHeight, SIDE / 2, bodyH)));
  parts.push(bubble(screen, 'data-height="right" data-bubble="height"', sideHeight(sketch.rightHeight, SIDE + BODY_W + SIDE / 2, bodyH)));

  // Altta "Toplam N cm".
  const baseline = bodyBottom + TOTAL_BASELINE;
  const mid = VIEW_W / 2;
  if (sketch.overall.missing) {
    parts.push(text(mid - 12, baseline, 'Toplam', { size: 12, weight: 600, fill: DOC_COLORS.muted, anchor: 'end' }));
    parts.push(missingBox(mid, baseline - TOTAL_BOX_LIFT, TOTAL_BOX_FONT));
    parts.push(text(mid + 12, baseline, 'cm', { size: 12, weight: 600, fill: DOC_COLORS.muted, anchor: 'start' }));
  } else {
    parts.push(text(mid, baseline, `Toplam ${sketch.overall.text} cm`, { size: 12, weight: 600, fill: DOC_COLORS.muted }));
  }

  return `<svg viewBox="0 0 ${VIEW_W} ${round(viewH)}" width="100%" role="img">${parts.join('')}</svg>`;
}
