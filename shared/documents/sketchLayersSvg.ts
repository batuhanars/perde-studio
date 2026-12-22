import { toTurkishUpperCase } from '../lib/text';
import {
  type ChainShape,
  BOX_STROKE_DP,
  chainShape,
  CURTAIN_OPACITY,
  DIAGONAL_STRIPE_WIDTH_DP,
  EDGE_STROKE_DP,
  FON_EDGE_STROKE_DP,
  FON_FOLD_OPACITY,
  FON_OPACITY,
  EXCLUDED_DASH_DP,
  EXCLUDED_GAP_DP,
  EXCLUDED_OPACITY,
  type FonFold,
  fonFoldLines,
  jaluziLines,
  panelLineSpacing,
  pliseStripeLines,
  RUSTIK_KNOB_INNER_RATIO,
  RUSTIK_KNOB_RADIUS_DP,
  RUSTIK_ROD_WIDTH_DP,
  tulGatherParts,
  verticalPatternLines,
  wingDivider,
} from '../drawing/patternGeometry';
import {
  CANVAS_LABEL_SEPARATOR,
  type FonOutline,
  fonOutline,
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
import { boxBase, layerDetailOps, layerFillOverride, panelLabelNeedsBackdrop } from '../drawing/layerDetails';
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

type Axis = (value: number) => number;

/** Fon ve toplamalı tül yolunun SVG `d` metni (ortak). */
function outlineSvgPath(o: FonOutline, X: Axis, Y: Axis): string {
  const P = (p: { x: number; y: number }) => `${X(p.x)} ${Y(p.y)}`;
  return `M${P(o.topOuter)}L${P(o.topInner)}${o.inner.map((piece) => `Q${P(piece.control)} ${P(piece.to)}`).join('')}L${P(o.bottomOuter)}Z`;
}

/** Kıvrım çizgilerinin SVG `d` metni (ortak). */
function foldsSvgPath(folds: readonly FonFold[], X: Axis, Y: Axis): string {
  const P = (p: { x: number; y: number }) => `${X(p.x)} ${Y(p.y)}`;
  return folds.map((fold) => `M${P(fold[0].from)}${fold.map((piece) => `Q${P(piece.control)} ${P(piece.to)}`).join('')}`).join('');
}

export function layerShapeSvg(placement: LayerPlacement, frame: LayerSvgFrame): string {
  const { originX, originY, scale: s } = frame;
  const X = (x: number) => r(originX + x * s);
  const Y = (y: number) => r(originY + y * s);
  const L = (d: number) => r(d * s);
  const dash = placement.included ? '' : ` stroke-dasharray="${L(EXCLUDED_DASH_DP)} ${L(EXCLUDED_GAP_DP)}"`;
  const edge = EDGE_STROKE_DP;
  const details = detailOpsSvg(layerDetailOps(placement, frame.body), frame);
  const line = (p1: { x: number; y: number }, p2: { x: number; y: number }, color: string, width: number) =>
    `<line x1="${X(p1.x)}" y1="${Y(p1.y)}" x2="${X(p2.x)}" y2="${Y(p2.y)}" stroke="${color}" stroke-width="${L(width)}"/>`;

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
    const tag = rustikLabel(placement, radius, frame.nameOnly === true);
    const tagSvg =
      tag === null
        ? ''
        : `<rect x="${X(tag.left)}" y="${Y(tag.top)}" width="${L(tag.right - tag.left)}" height="${L(tag.bottom - tag.top)}" rx="${L(3)}" fill="${DOC_COLORS.rustik}"/>` +
          `<text data-label="rustik" x="${X((tag.left + tag.right) / 2)}" y="${Y(tag.top + LABEL_HEIGHT_DP / 2 + FONT_DP * 0.35)}" font-family="${frame.fontFamily}" font-size="${r(FONT_DP * s)}" font-weight="700" letter-spacing="0.1em" fill="#FFFFFF" text-anchor="middle">${escapeHtml(tag.text)}</text>`;
    return layerGroup(placement, frame, `${rodSvg}${dots}${tagSvg}`);
  }

  if (placement.type === 'duvar_kagidi') {
    // Duvar kağıdı (L2): düz panel, duvar dolgusu (yeni renk yok), en altta.
    const box = `x="${X(placement.x)}" y="${Y(placement.y)}" width="${L(placement.width)}" height="${L(placement.height)}"`;
    return layerGroup(
      placement,
      frame,
      `<rect ${box} fill="${DOC_COLORS.wallFill}"/>${details}<rect ${box} fill="none" stroke="${DOC_COLORS.panelEdge}" stroke-width="${L(edge)}"${dash}/>`
    );
  }

  if (placement.type === 'guneslik') {
    // Güneşlik (C4-c): desensiz, opak düz kumaş, tülün arkasında.
    const box = `x="${X(placement.x)}" y="${Y(placement.y)}" width="${L(placement.width)}" height="${L(placement.height)}"`;
    const border = placement.included
      ? ''
      : `<rect ${box} fill="none" stroke="${DOC_COLORS.panelEdge}" stroke-width="${L(edge)}"${dash}/>`;
    return layerGroup(placement, frame, `<rect ${box} fill="${layerFillOverride(placement) ?? DOC_COLORS.guneslikFill}"/>${border}`);
  }

  if (placement.type === 'tul') {
    const gatherParts = tulGatherParts(placement);
    if (gatherParts.length > 0) {
      // Toplamalı tül (Revize AC): her parça için kıvrımlar ve kenar (PDF'te dolgu yok, AF/3); kanat ayracı yok.
      // PDF'te dolgu çizilmez (Revize AF/3): yarı saydam dolgu altında cam kutusu çizgileri gri/siyah iki tonda görünüyordu.
      // Kenar ve kıvrımlar opaklık grubunun dışında, tam opak (Revize AF/2).
      // Perde rengi seçiliyse (Revize AQ) parça dolgusu tül saydamlığında, çizgilerin altında (Tuvalle aynı); renksizde dolgu yok.
      const tint = layerFillOverride(placement);
      const fills =
        tint === null
          ? ''
          : `<g opacity="${CURTAIN_OPACITY}">${gatherParts.map((part) => `<path d="${outlineSvgPath(part.outline, X, Y)}" fill="${tint}"/>`).join('')}</g>`;
      const strokes = gatherParts
        .map(
          (part) =>
            `<path d="${foldsSvgPath(part.folds, X, Y)}" fill="none" stroke="${DOC_COLORS.tulGatherFold}" stroke-width="${L(edge)}"/>` +
            `<path d="${outlineSvgPath(part.outline, X, Y)}" fill="none" stroke="${DOC_COLORS.tulGatherEdge}" stroke-width="${L(edge)}"${dash}/>`
        )
        .join('');
      return layerGroup(placement, frame, `${fills}${strokes}${details}`);
    }
    const spacing = panelLineSpacing(placement.type);
    const lines = spacing === null ? [] : verticalPatternLines(placement, spacing);
    const color = DOC_COLORS.tulLine;
    const divider = wingDivider(placement);
    const box = `x="${X(placement.x)}" y="${Y(placement.y)}" width="${L(placement.width)}" height="${L(placement.height)}"`;
    const pattern =
      lines.length === 0
        ? ''
        : `<path d="${lines.map((l) => `M${X(l.x)} ${Y(l.y1)}V${Y(l.y2)}`).join('')}" fill="none" stroke="${color}" stroke-width="${L(edge)}"/>`;
    const border = placement.included
      ? ''
      : `<rect ${box} fill="none" stroke="${DOC_COLORS.panelEdge}" stroke-width="${L(edge)}"${dash}/>`;
    const wing = divider === null ? '' : line({ x: divider.x, y: divider.y1 }, { x: divider.x, y: divider.y2 }, DOC_COLORS.panelEdge, edge);
    return layerGroup(placement, frame, `<g opacity="${CURTAIN_OPACITY}"><rect ${box} fill="${layerFillOverride(placement) ?? DOC_COLORS.plainFill}"/>${pattern}${wing}${border}</g>${details}`);
  }

  if (placement.type === 'fon') {
    const outline = outlineSvgPath(fonOutline(placement), X, Y);
    const folds = foldsSvgPath(fonFoldLines(placement), X, Y);
    // Orta ve kaydırılmış fon gövdeyi aşabilir (M6/4): aşan kısım kırpılır.
    const fonClipId = `clip-fon-${placement.id}`;
    const clip = `<clipPath id="${fonClipId}"><rect x="${X(frame.body.left)}" y="${Y(frame.body.top)}" width="${L(frame.body.right - frame.body.left)}" height="${L(frame.body.bottom - frame.body.top)}"/></clipPath>`;
    return layerGroup(
      placement,
      frame,
      clip +
        `<g clip-path="url(#${fonClipId})">` +
        `<g opacity="${FON_OPACITY}">` +
        `<path d="${outline}" fill="${layerFillOverride(placement) ?? DOC_COLORS.fonFill}"/>` +
        `<path d="${folds}" fill="none" stroke="${DOC_COLORS.fonEdge}" stroke-opacity="${FON_FOLD_OPACITY}" stroke-width="${L(edge)}"/>` +
        `<path d="${outline}" fill="none" stroke="${DOC_COLORS.fonEdge}" stroke-width="${L(FON_EDGE_STROKE_DP)}"${dash}/>` +
        `</g>` +
        details +
        `</g>`
    );
  }

  // Mekanik kutu: stor düz, plise 45° taramalı, jaluzi yatay çizgili.
  const isPlise = placement.type === 'plise';
  const box = `x="${X(placement.x)}" y="${Y(placement.y)}" width="${L(placement.width)}" height="${L(placement.height)}"`;
  const clipId = `clip-${placement.id}`;
  const base = boxBase(placement);
  // Perde rengi (Revize AQ): kutu zemininin yerine geçer; tül storun tül bölmesinde tül saydamlığıyla.
  const override = layerFillOverride(placement);
  const fillAttr = override ?? (base.fill === null ? null : DOC_COLORS[base.fill]);
  const fillOpacity = override !== null && placement.type === 'tul_stor' && placement.pairPart === 'tul' ? ` opacity="${CURTAIN_OPACITY}"` : '';
  let inner = fillAttr === null ? '' : `<rect ${box} fill="${fillAttr}"${fillOpacity}/>`;
  if (isPlise) {
    inner +=
      `<clipPath id="${clipId}"><rect ${box}/></clipPath>` +
      `<g clip-path="url(#${clipId})">${pliseStripeLines(placement)
        .map((l) => line(l.p1, l.p2, DOC_COLORS.pliseStripe, DIAGONAL_STRIPE_WIDTH_DP))
        .join('')}</g>`;
  }
  if (placement.type === 'jaluzi') {
    inner += jaluziLines(placement)
      .map((l) => line(l.p1, l.p2, DOC_COLORS.panelEdge, edge))
      .join('');
  }
  inner += details;
  inner += `<rect ${box} fill="none" stroke="${DOC_COLORS[base.border]}" stroke-width="${L(BOX_STROKE_DP)}"${dash}/>`;
  return layerGroup(placement, frame, inner);
}

/** Zincir (C4-e): kutudan ayrı geçişte, bütün kutulardan sonra; dahil olmayanınki soluk. */
export function layerChainSvg(placement: LayerPlacement, frame: LayerSvgFrame): string {
  const chain = chainShape(placement, { bottom: frame.bodyBottom });
  if (chain === null) return '';
  const { originX, originY, scale: s } = frame;
  const X = (x: number) => r(originX + x * s);
  const Y = (y: number) => r(originY + y * s);
  const dim = placement.included ? '' : ` opacity="${EXCLUDED_OPACITY}"`;
  // Tül storun çift zincirinin ikinci çizgisi ve noktası (Revize AE).
  const twin =
    chain.twinX === undefined
      ? ''
      : `<line x1="${X(chain.twinX)}" y1="${Y(chain.y1)}" x2="${X(chain.twinX)}" y2="${Y(chain.y2)}" stroke="${DOC_COLORS.accent}" stroke-width="${r(EDGE_STROKE_DP * s)}"/>` +
        `<circle cx="${X(chain.twinX)}" cy="${Y(chain.dot.y)}" r="${r(chain.radius * s)}" fill="${DOC_COLORS.accent}"/>`;
  return (
    `<g data-chain="${placement.type}"${dim}>` +
    `<line x1="${X(chain.x)}" y1="${Y(chain.y1)}" x2="${X(chain.x)}" y2="${Y(chain.y2)}" stroke="${DOC_COLORS.accent}" stroke-width="${r(EDGE_STROKE_DP * s)}"/>` +
    `<circle cx="${X(chain.dot.x)}" cy="${Y(chain.dot.y)}" r="${r(chain.radius * s)}" fill="${DOC_COLORS.accent}"/>` +
    twin +
    '</g>'
  );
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
