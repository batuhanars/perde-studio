import type { DocMeasure, SketchLayer, WindowSketch } from '../domain/document';
import { toTurkishUpperCase } from '../lib/text';
import { escapeHtml } from './escapeHtml';
import { DOC_COLORS } from './documentColors';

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
const BODY_H = 76;
const BOX_STROKE = 1;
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
const VIEW_H = LABEL_H + TICK + BODY_H + TOTAL_H;
const BODY_TOP = LABEL_H + TICK;
const BODY_BOTTOM = BODY_TOP + BODY_H;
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
function sideHeight(measure: DocMeasure, cx: number): string {
  const cy = BODY_TOP + BODY_H / 2;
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

const isMechanicalType = (type: SketchLayer['type']): boolean => type === 'stor' || type === 'jaluzi' || type === 'plise';

/** Çizilecek mekanik adları: dahil olanlar, `segmentId` eşleşen (cam ya da camsız = `null`), ürün sırasıyla, büyük harf. */
function mechanicalNames(sketch: WindowSketch, segmentId: string | null): string[] {
  return sketch.layers
    .filter((layer) => layer.included && isMechanicalType(layer.type) && layer.segmentId === segmentId)
    .map((layer) => toTurkishUpperCase(layer.name));
}

/** Gövdeye ya da cama yığılan mekanik adları (alt alta, ortalı). */
function stackedLabels(labels: readonly string[], cx: number, cy: number): string {
  const step = 12;
  const first = cy - ((labels.length - 1) * step) / 2;
  return labels
    .map((label, index) =>
      text(cx, round(first + index * step + 3.5), label, { size: 10, weight: 700, fill: DOC_COLORS.accent, family: FONT_TEXT })
    )
    .join('');
}

/** Pencere çizimi SVG dizgesi. Parçasız pencere patlamaz: boş gövde + "Toplam ? cm". */
export function windowSketchSvg(sketch: WindowSketch): string {
  const parts: string[] = [];
  const pieces = sketch.pieces;
  const usable = BODY_W - GAP * Math.max(pieces.length - 1, 0);
  const weightSum = pieces.reduce((sum, piece) => sum + piece.weight, 0);

  // Gövde: üstü açık dikdörtgen (üst kenarı parçaların ⊓ işaretleri çizer).
  parts.push(
    `<path d="M${SIDE} ${BODY_TOP} V${BODY_BOTTOM} H${SIDE + BODY_W} V${BODY_TOP}" fill="${DOC_COLORS.sketchBody}" stroke="${DOC_COLORS.text}" stroke-width="1.5"/>`
  );

  if (pieces.length === 0) {
    parts.push(stackedLabels(mechanicalNames(sketch, null), SIDE + BODY_W / 2, BODY_TOP + BODY_H / 2));
  } else {
    let x = SIDE;
    for (const piece of pieces) {
      const width = weightSum > 0 ? (usable * piece.weight) / weightSum : usable / pieces.length;
      const cx = x + width / 2;
      const small = width < 28;
      if (piece.kind === 'glass') {
        parts.push(
          `<rect data-kind="glass" x="${round(x + 4)}" y="${BODY_TOP + 12}" width="${round(Math.max(width - 8, 2))}" height="${BODY_H - 24}" fill="${DOC_COLORS.glassFill}" stroke="${DOC_COLORS.accent}" stroke-width="1.5"/>`
        );
      }
      // ⊓ işareti ve üstünde ölçü.
      parts.push(
        `<path data-piece="${piece.kind}" d="M${round(x)} ${BODY_TOP} V${LABEL_H} H${round(x + width)} V${BODY_TOP}" fill="none" stroke="${DOC_COLORS.text}" stroke-width="1.5"/>`
      );
      parts.push(measureText(piece.width, round(cx), LABEL_H - LABEL_BASE_GAP, small ? 9 : LABEL_FONT));
      const pieceLabels = mechanicalNames(sketch, piece.id);
      if (pieceLabels.length > 0) parts.push(stackedLabels(pieceLabels, round(cx), BODY_TOP + BODY_H / 2));
      x += width + GAP;
    }
    const bodyLabels = mechanicalNames(sketch, null);
    if (bodyLabels.length > 0) parts.push(stackedLabels(bodyLabels, SIDE + BODY_W / 2, BODY_TOP + BODY_H / 2));
  }

  parts.push(sideHeight(sketch.leftHeight, SIDE / 2));
  parts.push(sideHeight(sketch.rightHeight, SIDE + BODY_W + SIDE / 2));

  // Altta "Toplam N cm".
  const baseline = BODY_BOTTOM + TOTAL_BASELINE;
  const mid = VIEW_W / 2;
  if (sketch.overall.missing) {
    parts.push(text(mid - 12, baseline, 'Toplam', { size: 12, weight: 600, fill: DOC_COLORS.muted, anchor: 'end' }));
    parts.push(missingBox(mid, baseline - TOTAL_BOX_LIFT, TOTAL_BOX_FONT));
    parts.push(text(mid + 12, baseline, 'cm', { size: 12, weight: 600, fill: DOC_COLORS.muted, anchor: 'start' }));
  } else {
    parts.push(text(mid, baseline, `Toplam ${sketch.overall.text} cm`, { size: 12, weight: 600, fill: DOC_COLORS.muted }));
  }

  return `<svg viewBox="0 0 ${VIEW_W} ${VIEW_H}" width="100%" role="img">${parts.join('')}</svg>`;
}
