/**
 * Katman zeminlerinin ortak çizim tarifi (Teslim Revize BN). Saf: RN ve Skia import etmez. Tuval (Skia), PDF ve
 * panel (SVG) zemini YALNIZ buradan okur. Koordinatlar dp, placement ile aynı uzayda; uygulamanın ürettiği
 * boylarda ölçekle değil dp ile çizilir. Seçenek geometrileri (çıta, motor, kurdele …) `layerDetails.ts`te.
 */
import { DOC_COLORS } from '../documents/documentColors';
import { isDarkHex, mix, BLACK_HEX, WHITE_HEX } from './layerColors';
import { type DrawOp, type GradientStop, layerFillOverride } from './layerDetails';
import { BOX_STROKE_DP, EDGE_STROKE_DP } from './patternGeometry';
import { fabricSurface } from './layerSurfaceFabric';
import type { LayerPlacement } from './productLayerGeometry';

/** Bir katmanın zemini, çizim sırasıyla: `fill` -> `lines` -> (detaylar) -> `border`. */
export interface LayerSurface {
  /** Yalnız `fill` grubunun saydamlığı (tül); diğerlerinde 1. Grup olarak uygulanır. */
  opacity: number;
  fill: DrawOp[];
  /** Zeminin üstünde, detayların altında, tam opak (kumaş kenarı). */
  lines: DrawOp[];
  /** Detayların üstünde (kutu kenarı). */
  border: DrawOp[];
}

/** Bir katmanın zemini en çok bu kadar işlem (hız sınırı, testle bağlı). */
export const SURFACE_MAX_OPS = 150;

/** Lamel/bant arkasından görünen cam. */
const GLASS_HEX = '#DCE8EF';
const TUL_MESH_HEX = '#8FA0A3';
const TUL_PROFILE_HEX = '#E4E8E9';
const PLISE_PROFILE_HEX = '#B9C3C5';
const DIKEY_CHAIN_HEX = '#7E8C8F';
/** Renk seçilmemiş mekanik zemini ve zebra bandının koyulaştığı ton (mevcut stor renkleri). */
const COLORLESS_HEX = DOC_COLORS.storFill;
const NAVY_HEX = DOC_COLORS.storBorder;

/** Kasa ve profiller bu boydan küçük kutuda orantılı küçülür. */
const FULL_PROFILE_HEIGHT_DP = 40;
const FULL_PROFILE_WIDTH_DP = 24;

type Box = { x: number; y: number; width: number; height: number };

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

/** Profil küçültme oranı (0-1). */
const profileScale = (box: Box) => Math.max(0, Math.min(1, box.height / FULL_PROFILE_HEIGHT_DP, box.width / FULL_PROFILE_WIDTH_DP));

function hexLine(x1: number, y1: number, x2: number, y2: number, hex: string, width: number, opacity?: number): DrawOp {
  return { op: 'line', p1: { x: x1, y: y1 }, p2: { x: x2, y: y2 }, color: 'frame', hex, width, ...(opacity === undefined ? {} : { opacity }) };
}

function hexRect(x: number, y: number, width: number, height: number, hex: string, opacity?: number): DrawOp {
  return { op: 'rect', x, y, width, height, hex, ...(opacity === undefined ? {} : { opacity }) };
}

function gradient(box: Box, direction: 'horizontal' | 'vertical', stops: GradientStop[]): DrawOp {
  return { op: 'gradient', x: box.x, y: box.y, width: box.width, height: box.height, direction, stops };
}

const solidStops = (entries: readonly (readonly [number, string])[]): GradientStop[] => entries.map(([offset, hex]) => ({ offset, hex }));

/** Profil (kasa, alt çıta): üstten açık, alttan koyu. */
function bar(x: number, y: number, width: number, height: number, hex: string): DrawOp {
  return gradient({ x, y, width, height }, 'vertical', solidStops([[0, mix(hex, WHITE_HEX, 0.4)], [1, mix(hex, BLACK_HEX, 0.35)]]));
}

/** Kasanın altına düşen gölge. */
function shadow(x: number, y: number, width: number, height: number, opacity = 0.32): DrawOp {
  return gradient({ x, y, width, height }, 'vertical', [
    { offset: 0, hex: BLACK_HEX, opacity },
    { offset: 1, hex: BLACK_HEX, opacity: 0 },
  ]);
}

/** Rengin ışık ve gölge tonu. */
function tones(hex: string): { dark: boolean; hi: string; lo: string } {
  const dark = isDarkHex(hex);
  return { dark, hi: mix(hex, WHITE_HEX, dark ? 0.35 : 0.75), lo: mix(hex, BLACK_HEX, dark ? 0.5 : 0.3) };
}

// ---------------------------------------------------------------------------
// Jaluzi

const JALUZI_PITCH_DP = 9;
const JALUZI_RAIL_DP = 8;
const JALUZI_FOOT_DP = 6;
const JALUZI_MIN_SLATS = 4;
const JALUZI_MAX_SLATS = 60;
const CORD_GAP_DP = 1.5;

/** İp çiftlerinin kutu içi oranları; dar kutuda azalır. */
const cordRatios = (width: number): readonly number[] => (width < 60 ? [0.5] : width < 110 ? [0.18, 0.82] : [0.14, 0.5, 0.86]);

function jaluzi(box: Box, color: string): DrawOp[] {
  const { x, y, width, height } = box;
  const { dark, hi, lo } = tones(color);
  const k = profileScale(box);
  const rail = JALUZI_RAIL_DP * k;
  const foot = JALUZI_FOOT_DP * k;
  const count = clamp(Math.round((height - rail - foot) / JALUZI_PITCH_DP), JALUZI_MIN_SLATS, JALUZI_MAX_SLATS);
  const pitch = (height - rail - foot) / count;
  const top = y + rail;
  const ops: DrawOp[] = [hexRect(x, y, width, height, GLASS_HEX)];
  for (let i = 0; i < count; i += 1) {
    const at = top + i * pitch;
    ops.push(gradient({ x, y: at, width, height: pitch * 0.8 }, 'vertical', solidStops([[0, hi], [0.35, color], [1, lo]])));
    ops.push(hexLine(x, at + pitch * 0.8, x + width, at + pitch * 0.8, mix(color, BLACK_HEX, 0.55), 0.5, 0.8));
  }
  const cord = mix(color, dark ? WHITE_HEX : BLACK_HEX, 0.45);
  const gap = Math.min(CORD_GAP_DP, width / 8);
  for (const ratio of cordRatios(width)) {
    for (const offset of [-gap, gap]) {
      const at = x + width * ratio + offset;
      ops.push(hexLine(at, top, at, y + height - foot, cord, 0.6, 0.9));
    }
  }
  ops.push(shadow(x, top, width, Math.min(7 * k, height - rail)), bar(x, y, width, rail, color), bar(x, y + height - foot, width, foot, color));
  return ops;
}

// ---------------------------------------------------------------------------
// Stor

const STOR_ROLL_DP = 11;
const STOR_FOOT_DP = 6;

function stor(box: Box, color: string): DrawOp[] {
  const { x, y, width, height } = box;
  const { dark, hi, lo } = tones(color);
  const k = profileScale(box);
  const roll = STOR_ROLL_DP * k;
  const foot = STOR_FOOT_DP * k;
  return [
    hexRect(x, y, width, height, color),
    gradient(box, 'horizontal', [
      { offset: 0, hex: WHITE_HEX, opacity: dark ? 0.05 : 0.16 },
      { offset: 1, hex: BLACK_HEX, opacity: 0.06 },
    ]),
    shadow(x, y + roll, width, Math.min(14 * k, height - roll)),
    gradient({ x, y, width, height: roll }, 'vertical', solidStops([[0, lo], [0.35, hi], [0.6, color], [1, lo]])),
    shadow(x, y + height - foot - 3 * k, width, 3 * k, 0.25),
    bar(x, y + height - foot, width, foot, color),
  ];
}

// ---------------------------------------------------------------------------
// Dikey stor

const DIKEY_SLAT_DP = 15;
const DIKEY_RAIL_DP = 8;
const DIKEY_MIN_SLATS = 3;
const DIKEY_MAX_SLATS = 60;

function dikeyStor(box: Box, color: string): DrawOp[] {
  const { x, y, width, height } = box;
  const { dark, hi, lo } = tones(color);
  const k = profileScale(box);
  const rail = DIKEY_RAIL_DP * k;
  const count = clamp(Math.round(width / DIKEY_SLAT_DP), DIKEY_MIN_SLATS, DIKEY_MAX_SLATS);
  const pitch = width / count;
  const weight = mix(color, dark ? WHITE_HEX : BLACK_HEX, 0.3);
  const ops: DrawOp[] = [hexRect(x, y, width, height, GLASS_HEX)];
  for (let i = 0; i < count; i += 1) {
    const left = x + i * pitch;
    ops.push(gradient({ x: left, y: y + rail, width: pitch * 0.9, height: height - rail - 5 * k }, 'horizontal', solidStops([[0, lo], [0.3, color], [0.8, hi], [1, color]])));
    ops.push(hexRect(left, y + height - 8 * k, pitch * 0.9, 3 * k, weight));
  }
  ops.push(
    hexLine(x, y + height - 4 * k, x + width, y + height - 4 * k, DIKEY_CHAIN_HEX, 0.8),
    shadow(x, y + rail, width, Math.min(7 * k, height - rail)),
    bar(x, y, width, rail, color)
  );
  return ops;
}

// ---------------------------------------------------------------------------
// Zebra

const ZEBRA_RAIL_DP = 11;
const ZEBRA_FOOT_DP = 6;
export const ZEBRA_BAND_COUNT = 6;
const ZEBRA_SHEER_LINE_DP = 2;
const ZEBRA_MAX_SHEER_LINES = 20;

function zebra(box: Box, color: string, chosen: boolean): DrawOp[] {
  const { x, y, width, height } = box;
  const dark = isDarkHex(color);
  const k = profileScale(box);
  const rail = ZEBRA_RAIL_DP * k;
  const foot = ZEBRA_FOOT_DP * k;
  const pitch = (height - rail - foot) / ZEBRA_BAND_COUNT;
  const solid = chosen ? color : mix(color, NAVY_HEX, 0.38);
  const ops: DrawOp[] = [hexRect(x, y, width, height, mix(color, WHITE_HEX, dark ? 0.55 : 0.72))];
  const sheerLines = clamp(Math.floor((pitch * 0.45) / ZEBRA_SHEER_LINE_DP), 0, ZEBRA_MAX_SHEER_LINES);
  for (let i = 0; i < ZEBRA_BAND_COUNT; i += 1) {
    const at = y + rail + i * pitch;
    const gap = sheerLines === 0 ? 0 : (pitch * 0.45) / sheerLines;
    for (let line = 1; line <= sheerLines; line += 1) ops.push(hexLine(x, at + line * gap, x + width, at + line * gap, solid, 0.5, 0.28));
    ops.push(gradient({ x, y: at + pitch * 0.46, width, height: pitch * 0.54 }, 'vertical', solidStops([[0, mix(solid, WHITE_HEX, 0.14)], [0.5, solid], [1, mix(solid, BLACK_HEX, 0.16)]])));
  }
  ops.push(shadow(x, y + rail, width, Math.min(8 * k, height - rail)), bar(x, y, width, rail, color), bar(x, y + height - foot, width, foot, color));
  return ops;
}

// ---------------------------------------------------------------------------
// Tül stor: üst bölme tül ağı (alt bölme stor)

const TUL_MESH_DP = 3;
/** İki yöndeki ağ çizgilerinin toplam üst sınırı; büyük kutuda ağ seyrekleşir. */
const TUL_MESH_MAX_LINES = 130;

function tulMesh(box: Box, color: string | null): DrawOp[] {
  const { x, y, width, height } = box;
  const k = profileScale(box);
  const rail = STOR_ROLL_DP * k;
  const foot = STOR_FOOT_DP * k;
  const spacing = Math.max(TUL_MESH_DP, (width + height) / TUL_MESH_MAX_LINES);
  const ops: DrawOp[] = [hexRect(x, y, width, height, GLASS_HEX), color === null ? hexRect(x, y, width, height, WHITE_HEX, 0.72) : hexRect(x, y, width, height, color, 0.5)];
  for (let at = spacing; at < width; at += spacing) ops.push(hexLine(x + at, y, x + at, y + height, TUL_MESH_HEX, 0.4, 0.5));
  for (let at = spacing; at < height; at += spacing) ops.push(hexLine(x, y + at, x + width, y + at, TUL_MESH_HEX, 0.4, 0.35));
  ops.push(shadow(x, y + rail, width, Math.min(10 * k, height - rail), 0.22), bar(x, y, width, rail, TUL_PROFILE_HEX), bar(x, y + height - foot, width, foot, TUL_PROFILE_HEX));
  return ops;
}

// ---------------------------------------------------------------------------
// Plise: zikzak kenarlı kıvrımlar

const PLISE_PITCH_DP = 11;
const PLISE_PROFILE_DP = 7;
const PLISE_MIN_PLEATS = 5;
const PLISE_MAX_PLEATS = 45;
const PLISE_INSET_DP = 3;
const PLISE_ZIG_DP = 4;

function plise(box: Box, color: string): DrawOp[] {
  const { x, y, width, height } = box;
  const dark = isDarkHex(color);
  const profile = PLISE_PROFILE_DP * profileScale(box);
  const inset = Math.min(PLISE_INSET_DP, width / 8);
  const left = x + inset;
  const right = x + width - inset;
  const zig = Math.min(PLISE_ZIG_DP, (right - left) / 4);
  const count = clamp(Math.round((height - 2 * profile) / PLISE_PITCH_DP), PLISE_MIN_PLEATS, PLISE_MAX_PLEATS);
  const pitch = (height - 2 * profile) / count;
  const up = mix(color, WHITE_HEX, dark ? 0.2 : 0.5);
  const down = mix(color, BLACK_HEX, dark ? 0.35 : 0.13);
  const crease = mix(color, dark ? WHITE_HEX : BLACK_HEX, 0.38);
  const ops: DrawOp[] = [hexRect(x, y, width, height, GLASS_HEX)];
  for (let i = 0; i < count; i += 1) {
    const top = y + profile + i * pitch;
    const middle = top + pitch / 2;
    ops.push({ op: 'polygon', hex: up, points: [{ x: left + zig, y: top }, { x: right - zig, y: top }, { x: right, y: middle }, { x: left, y: middle }] });
    ops.push({ op: 'polygon', hex: down, points: [{ x: left, y: middle }, { x: right, y: middle }, { x: right - zig, y: top + pitch }, { x: left + zig, y: top + pitch }] });
    if (i > 0) ops.push(hexLine(left + zig, top, right - zig, top, crease, 0.7, 0.7));
  }
  ops.push(bar(x, y, width, profile, PLISE_PROFILE_HEX), bar(x, y + height - profile, width, profile, PLISE_PROFILE_HEX));
  return ops;
}

// ---------------------------------------------------------------------------
// Katlama (BM düzeni: %84 / 4 kat, etek 3 kıvrım)

export const KATLAMA_MAIN_RATIO = 0.84;
export const KATLAMA_FOLD_COUNT = 4;
export const KATLAMA_HEM_WAVE_COUNT = 3;

function katlama(box: Box, color: string): DrawOp[] {
  const { x, y, width, height } = box;
  const { dark, hi, lo } = tones(color);
  const main = height * KATLAMA_MAIN_RATIO;
  const heights = [
    ...Array<number>(KATLAMA_FOLD_COUNT).fill(main / KATLAMA_FOLD_COUNT),
    ...Array<number>(KATLAMA_HEM_WAVE_COUNT).fill((height - main) / KATLAMA_HEM_WAVE_COUNT),
  ];
  const divider = mix(color, dark ? WHITE_HEX : BLACK_HEX, 0.5);
  let top = y;
  return heights.flatMap((pieceHeight, piece): DrawOp[] => {
    const fold = gradient({ x, y: top, width, height: pieceHeight }, 'vertical', solidStops([[0, piece > 0 ? hi : color], [0.18, color], [0.6, color], [1, lo]]));
    top += pieceHeight;
    // Son parçanın altı kutu kenarıdır, çizgi çizilmez.
    return piece < heights.length - 1 ? [fold, hexLine(x, top, x + width, top, divider, 0.8, 0.8)] : [fold];
  });
}

// ---------------------------------------------------------------------------

function mechanicalFill(placement: LayerPlacement, box: Box): DrawOp[] {
  const chosen = layerFillOverride(placement);
  const color = chosen ?? COLORLESS_HEX;
  switch (placement.type) {
    case 'jaluzi':
      return jaluzi(box, color);
    case 'stor':
      return stor(box, color);
    case 'dikey_stor':
      return dikeyStor(box, color);
    case 'zebra':
      return zebra(box, color, chosen !== null);
    case 'tul_stor':
      return placement.pairPart === 'tul' ? tulMesh(box, chosen) : stor(box, color);
    case 'plise':
      return plise(box, color);
    case 'katlama':
      return katlama(box, color);
    default:
      return [];
  }
}

export function layerSurfaceOps(placement: LayerPlacement): LayerSurface {
  const box: Box = { x: placement.x, y: placement.y, width: placement.width, height: placement.height };
  const dash = placement.included ? {} : { dash: true };
  if (placement.type === 'duvar_kagidi') {
    return {
      opacity: 1,
      fill: [{ op: 'rect', ...box, fill: 'wallFill' }],
      lines: [],
      border: [{ op: 'rect', ...box, stroke: 'pattern', strokeWidth: EDGE_STROKE_DP, ...dash }],
    };
  }
  if (placement.type === 'fon' || placement.type === 'tul' || placement.type === 'guneslik') return { ...fabricSurface(placement), border: [] };
  return { opacity: 1, fill: mechanicalFill(placement, box), lines: [], border: [{ op: 'rect', ...box, stroke: 'storBorder', strokeWidth: BOX_STROKE_DP, ...dash }] };
}
