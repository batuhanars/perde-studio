import { toTurkishUpperCase } from '../lib/text';
import {
  type ChainShape,
  chainShape,
  EDGE_STROKE_DP,
  EXCLUDED_OPACITY,
  RUSTIK_KNOB_INNER_RATIO,
  RUSTIK_KNOB_RADIUS_DP,
  RUSTIK_ROD_WIDTH_DP,
} from '../drawing/patternGeometry';
import {
  CANVAS_LABEL_SEPARATOR,
  LABEL_HEIGHT_DP,
  LABEL_TOP_OFFSET,
  labelFits,
  labelLength,
  labelOrientation,
  type BodyRect,
  type CanvasLabel,
  type LayerPlacement,
  rustikCenters,
  rustikLabel,
  rustikLine,
} from '../drawing/productLayerGeometry';
import { panelLabelSpot } from '../drawing/labelPlacement';
import { chainStrokes, layerDetailOps, panelLabelNeedsBackdrop } from '../drawing/layerDetails';
import { type LayerSurface, layerSurfaceOps } from '../drawing/layerSurface';
import { LIGHT_MARK_HEX } from '../drawing/layerColors';
import { DOC_COLORS } from './documentColors';
import { detailOpsSvg } from './detailOpsSvg';
import { escapeHtml } from './escapeHtml';

/**
 * Pencere çizimi katmanları (Teslim C3): tuvaldeki Skia çiziminin SVG karşılığı.
 * Koordinatlar `placements` (dp) ile `src/drawing/` fonksiyonlarından gelir, burada
 * yalnız dp -> viewBox birimine çeviri (`scale`) ve SVG dizgesi var; ikinci
 * geometri hesabı yok. Her şekil grubu `data-layer="<type>"` taşır.
 */

export interface LayerSvgFrame {
  /** Gövdenin (0, 0) noktasının viewBox'taki yeri. */
  originX: number;
  originY: number;
  /** dp -> viewBox birimi (`SKETCH_SCALE`). */
  scale: number;
  /** Gövdenin alt kenarı (dp), zincir sınırı. */
  bodyBottom: number;
  /** Gövde dikdörtgeni (dp): katman detaylarının sınırı (Teslim Revize M1). */
  body: BodyRect;
  fontFamily: string;
  /**
   * Katmanlara `data-layer-id` yazılır (Web D7c: panel tuvalinde ürüne tıklama). Yalnız ekran çizimi açar; PDF çizimi
   * (`document`) açmaz, çıktısı bayt bayt aynı kalır.
   */
  layerIds?: boolean;
  /** PDF belge çizimi (Teslim AZ3): Rustik etiketi yalnız "RUSTİK" yazar, uzunluk tabloda. */
  nameOnly?: boolean;
  /** `false`: Rustik etiketi hiç yazılmaz (panel perde önizlemesi, Teslim BR). */
  rustikLabels?: boolean;
}

const FONT_DP = 12;

function r(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Katman grubu: dahil olmayan, tüm şekle ek opaklık verir (C-e). */
function layerGroup(placement: LayerPlacement, frame: LayerSvgFrame, inner: string): string {
  const dim = placement.included ? '' : ` opacity="${EXCLUDED_OPACITY}"`;
  const id = frame.layerIds === true ? ` data-layer-id="${escapeHtml(placement.id)}"` : '';
  return `<g data-layer="${placement.type}"${id}${dim}>${inner}</g>`;
}

export function layerShapeSvg(placement: LayerPlacement, frame: LayerSvgFrame): string {
  const { originX, originY, scale: s } = frame;
  const X = (x: number) => r(originX + x * s);
  const Y = (y: number) => r(originY + y * s);
  const L = (d: number) => r(d * s);
  const details = detailOpsSvg(layerDetailOps(placement, frame.body), frame);

  if (placement.type === 'rustik') {
    // Teslim AZ: koyu kalın çubuk (yuvarlak uçlu), halkalı başlıklar, çubuğun altında "RUSTİK <cm>" etiketi.
    const radius = RUSTIK_KNOB_RADIUS_DP;
    const rod = rustikLine(placement, radius);
    const rodSvg =
      rod === null
        ? ''
        : `<line x1="${X(rod.p1.x)}" y1="${Y(rod.p1.y)}" x2="${X(rod.p2.x)}" y2="${Y(rod.p2.y)}" stroke="${DOC_COLORS.rustik}" stroke-width="${L(RUSTIK_ROD_WIDTH_DP)}" stroke-linecap="round"/>`;
    const dots = rustikCenters(placement, radius)
      .map(
        (center) =>
          `<circle cx="${X(center.x)}" cy="${Y(center.y)}" r="${L(radius)}" fill="${DOC_COLORS.rustik}"/>` +
          `<circle cx="${X(center.x)}" cy="${Y(center.y)}" r="${L(radius * RUSTIK_KNOB_INNER_RATIO)}" fill="${DOC_COLORS.rustikInner}"/>`
      )
      .join('');
    const tag = frame.rustikLabels === false ? null : rustikLabel(placement, radius, frame.nameOnly === true);
    const tagSvg =
      tag === null
        ? ''
        : `<rect x="${X(tag.left)}" y="${Y(tag.top)}" width="${L(tag.right - tag.left)}" height="${L(tag.bottom - tag.top)}" rx="${L(3)}" fill="${DOC_COLORS.rustik}"/>` +
          `<text data-label="rustik" x="${X((tag.left + tag.right) / 2)}" y="${Y(tag.top + LABEL_HEIGHT_DP / 2 + FONT_DP * 0.35)}" font-family="${frame.fontFamily}" font-size="${r(FONT_DP * s)}" font-weight="700" letter-spacing="0.1em" fill="#FFFFFF" text-anchor="middle">${escapeHtml(tag.text)}</text>`;
    return layerGroup(placement, frame, `${rodSvg}${dots}${tagSvg}`);
  }

  const surface = surfaceSvg(layerSurfaceOps(placement), details, frame);
  // Orta ve kaydırılmış fon gövdeyi aşabilir (M6/4): aşan kısım kırpılır.
  if (placement.type !== 'fon') return layerGroup(placement, frame, surface);
  const fonClipId = `clip-fon-${placement.id}`;
  const clip = `<clipPath id="${fonClipId}"><rect x="${X(frame.body.left)}" y="${Y(frame.body.top)}" width="${L(frame.body.right - frame.body.left)}" height="${L(frame.body.bottom - frame.body.top)}"/></clipPath>`;
  return layerGroup(placement, frame, `${clip}<g clip-path="url(#${fonClipId})">${surface}</g>`);
}

/** Zemin + detaylar (ortak sıra: dolgu, kenar çizgisi, detay, üst kenar). */
function surfaceSvg(surface: LayerSurface, details: string, frame: LayerSvgFrame): string {
  const fill = detailOpsSvg(surface.fill, frame);
  const grouped = surface.opacity === 1 ? fill : `<g opacity="${surface.opacity}">${fill}</g>`;
  return `${grouped}${detailOpsSvg(surface.lines, frame)}${details}${detailOpsSvg(surface.border, frame)}`;
}

/** Zincir (C4-e): kutudan ayrı geçişte, bütün kutulardan sonra; dahil olmayanınki soluk. */
export function layerChainSvg(placement: LayerPlacement, frame: LayerSvgFrame): string {
  const chain = chainShape(placement, { bottom: frame.bodyBottom });
  if (chain === null) return '';
  const { originX, originY, scale: s } = frame;
  const X = (x: number) => r(originX + x * s);
  const Y = (y: number) => r(originY + y * s);
  const dim = placement.included ? '' : ` opacity="${EXCLUDED_OPACITY}"`;
  const { lines, dots } = chainStrokes(placement, chain);
  const color = (light: boolean) => (light ? LIGHT_MARK_HEX : DOC_COLORS.accent);
  const markup =
    lines
      .map((l) => `<line x1="${X(l.x)}" y1="${Y(l.y1)}" x2="${X(l.x)}" y2="${Y(l.y2)}" stroke="${color(l.light)}" stroke-width="${r(EDGE_STROKE_DP * s)}"/>`)
      .join('') + dots.map((d) => `<circle cx="${X(d.x)}" cy="${Y(d.y)}" r="${r(chain.radius * s)}" fill="${color(d.light)}"/>`).join('');
  return `<g data-chain="${placement.type}"${dim}>${markup}</g>`;
}

/** Kutu etiketi beyaz konturunun kalınlığı, yazı boyunun oranı (Teslim Z); `paint-order` ile yalnız dış yarısı görünür. */
const LABEL_HALO_WIDTH_RATIO = 0.35;

/**
 * Katman etiketi (tuvaldeki kuralla): panelde `labelFits`, kutuda `labelOrientation`
 * (yatay / -90° dikey / gizli). Sığmayan ölçü `productCanvasLabel` ile zaten
 * düşmüştür; sığmayan ad yazılmaz.
 */
export function layerLabelSvg(
  placement: LayerPlacement,
  label: CanvasLabel,
  frame: LayerSvgFrame,
  chains: readonly ChainShape[] = []
): string {
  const { originX, originY, scale: s } = frame;
  const X = (x: number) => r(originX + x * s);
  const Y = (y: number) => r(originY + y * s);
  if (label.name === '') return '';

  const stacked = label.stacked === true && label.measure !== null;
  const content =
    escapeHtml(toTurkishUpperCase(label.name)) +
    (label.measure === null || stacked
      ? ''
      : `<tspan fill="${DOC_COLORS.text}">${escapeHtml(`${CANVAS_LABEL_SEPARATOR}${label.measure}`)}</tspan>`);
  // Kutu etiketinde okunurluk zemini (Teslim Z): beyaz kontur yazının ALTINDA kalır (`paint-order`).
  const halo =
    placement.shape === 'box' || panelLabelNeedsBackdrop(placement) ? ` stroke="${DOC_COLORS.labelHalo}" stroke-width="${r(FONT_DP * s * LABEL_HALO_WIDTH_RATIO)}" stroke-linejoin="round" paint-order="stroke"` : '';
  const attrs = (extra: string) =>
    `<text data-label="${placement.type}" font-family="${frame.fontFamily}" font-size="${r(FONT_DP * s)}" font-weight="700" ` +
    `letter-spacing="0.1em" fill="${placement.type === 'fon' ? DOC_COLORS.fonEdge : DOC_COLORS.secondary}" text-anchor="middle"${halo}${extra}>${content}</text>`;
  // Taban çizgisi: satır ortası + yazı boyunun ~%35'i.
  const baselineOffset = LABEL_HEIGHT_DP / 2 + FONT_DP * 0.35;

  // İki satırlı etiket (Revize T4): ad, altında muted ölçü; iki ayrı <text>, ikisi de `data-label`.
  const measureText = (extra: string) =>
    `<text data-label="${placement.type}" data-label-part="measure" font-family="${frame.fontFamily}" font-size="${r(FONT_DP * s * (label.measureScale ?? 1))}" font-weight="700" ` +
    `letter-spacing="0.1em" fill="${DOC_COLORS.text}" text-anchor="middle"${halo}${extra}>${escapeHtml(label.measure ?? '')}</text>`;
  const stackedSvg = (cx: number, top: number) =>
    attrs(` x="${X(cx)}" y="${Y(top + baselineOffset)}"`) + measureText(` x="${X(cx)}" y="${Y(top + LABEL_HEIGHT_DP + baselineOffset)}"`);

  if (placement.shape === 'box') {
    const cx = placement.x + placement.width / 2;
    // İki satır kararı `productCanvasLabel`de verilmiştir (küçültülmüş ölçü satırı `text` ile ölçülemez).
    if (stacked && label.vertical === true) {
      // İki satır dikey (Revize AV1): kutunun ortasında −90°; ad ilk satır (solda), ölçü ikinci satır (sağda).
      const cy = placement.y + placement.height / 2;
      const rotate = (line: number) => ` x="0" y="${r((line * LABEL_HEIGHT_DP + FONT_DP * 0.35) * s)}" transform="translate(${X(cx)} ${Y(cy)}) rotate(-90)"`;
      return attrs(rotate(-0.5)) + measureText(rotate(0.5));
    }
    if (stacked) return stackedSvg(cx, placement.y + LABEL_TOP_OFFSET);
    const orientation = labelOrientation(label.text, placement.width, placement.height);
    if (orientation === 'hidden') return '';
    if (orientation === 'horizontal') {
      return attrs(` x="${X(cx)}" y="${Y(placement.y + LABEL_TOP_OFFSET + baselineOffset)}"`);
    }
    const cy = placement.y + placement.height / 2;
    return attrs(` x="0" y="0" transform="translate(${X(cx)} ${Y(cy + FONT_DP * 0.35)}) rotate(-90)"`);
  }
  if (!stacked && !labelFits(label.text, placement.labelWidth)) return '';
  // Zincirle kesişen tül/güneşlik etiketi dilimi içinde kayar ya da alt satıra iner (E3).
  const spot = panelLabelSpot(placement, labelLength(label.text), chains, { bottom: frame.bodyBottom }, stacked ? 2 : 1);
  if (stacked) return stackedSvg(spot.cx, spot.top);
  return attrs(` x="${X(spot.cx)}" y="${Y(spot.top + baselineOffset)}"`);
}
