import { DashPathEffect, Group, Path, Rect, Skia } from '@shopify/react-native-skia';

import { hasMark } from '../../../domain/mark';
import type { Mark } from '../../../domain/types';
import { SKIA_COLORS } from '../../../theme/skiaColors';
import type { BodyRect } from './productLayerGeometry';

/**
 * İşaret ölçüleri — hepsi tasarımın işaret varyantından, **gövdeye oranlanmış**
 * (`Perde Olcu Ekrani.dc.html` satır 251-267; o pencerenin gövdesi 400x270).
 * Piksel sabiti yazılmıyor: tuvaldeki gövde cihazdan cihaza değişiyor.
 */
const RATIOS = {
  /** Kavis: `left:14 right:14 top:36 height:64` (satır 255). */
  curve: { inset: 14 / 400, top: 36 / 270, height: 64 / 270 },
  /** Kalorifer payı: `left:60 width:96 height:38` (satır 259). */
  radiatorGap: { left: 60 / 400, width: 96 / 400, height: 38 / 270 },
  /** Çentik: `right:78 width:70 height:24` (satır 262). */
  notch: { right: 78 / 400, width: 70 / 400, height: 24 / 270 },
  /** Eşik: alt kenarda `height:9` taralı şerit (satır 265). */
  sill: { height: 9 / 270, dash: 6 / 400, gap: 6 / 400 },
} as const;

const STROKE = 2;

interface MarkShapesProps {
  marks: readonly Mark[];
  body: BodyRect;
}

/**
 * Pencereye düşen işaretlerin Skia geometrisi (F0-11 — contract §7j).
 *
 * Dört işaretin dördü de tasarımda çizili (satır 251-267); hiçbiri
 * uydurulmadı. Etiketler (`KAVİS`, `KALORİFER`, `ÇENTİK`) Skia `Text` ile
 * değil RN katmanında — `MarkLabels` (contract §1).
 *
 * Tasarımın işaret varyantı hepsini **aynı anda** çiziyor ve çakışmıyorlar:
 * kavis üstte, kalorifer solda-altta, çentik sağda-altta, eşik alt kenarda
 * ince şerit. Konumlar bu yüzden sabit oran — Faz 0'da işaretin yeri
 * seçilmiyor (isterlerde de yok).
 */
export function MarkShapes({ marks, body }: MarkShapesProps) {
  const width = body.right - body.left;
  const height = body.bottom - body.top;
  if (width <= 0 || height <= 0) return null;

  return (
    <Group>
      {hasMark(marks, 'curve') && <CurveMark body={body} width={width} height={height} />}
      {hasMark(marks, 'radiatorGap') && <RadiatorGapMark body={body} width={width} height={height} />}
      {hasMark(marks, 'notch') && <NotchMark body={body} width={width} height={height} />}
      {hasMark(marks, 'sill') && <SillMark body={body} width={width} height={height} />}
    </Group>
  );
}

interface ShapeProps {
  body: BodyRect;
  width: number;
  height: number;
}

/**
 * Kavis — perde etek çizgisi (tasarım satır 255: `border:2px dashed primary;
 * border-top:none;border-radius:0 0 180px 180px`).
 *
 * CSS'teki "alt köşeleri çok yuvarlak, üstü açık kutu" tek bir aşağı doğru
 * kavisle aynı şeyi anlatıyor: soldan başlar, ortada en alta iner, sağda geri
 * çıkar. Skia'da ikinci dereceden bir eğri (`quadTo`) ile çiziliyor.
 */
function CurveMark({ body, width, height }: ShapeProps) {
  const inset = width * RATIOS.curve.inset;
  const top = body.top + height * RATIOS.curve.top;
  const bottom = top + height * RATIOS.curve.height;

  const path = Skia.Path.Make();
  path.moveTo(body.left + inset, top);
  // Kontrol noktası eğrinin ortasının iki katı derinlikte: quadratic eğri
  // kontrol noktasının yarısı kadar sarkar, böylece eğrinin dibi tam `bottom`.
  path.quadTo(body.left + width / 2, top + (bottom - top) * 2, body.right - inset, top);

  return (
    <Path path={path} style="stroke" strokeWidth={STROKE} color={SKIA_COLORS.markCurve}>
      <DashPathEffect intervals={[6, 5]} />
    </Path>
  );
}

/** Kalorifer payı — alt kenarda pay kutusu (tasarım satır 259). */
function RadiatorGapMark({ body, width, height }: ShapeProps) {
  const boxWidth = width * RATIOS.radiatorGap.width;
  const boxHeight = height * RATIOS.radiatorGap.height;
  const x = body.left + width * RATIOS.radiatorGap.left;
  const y = body.bottom - boxHeight;

  return (
    <Group>
      <Rect x={x} y={y} width={boxWidth} height={boxHeight} color={SKIA_COLORS.markGapFill} />
      <BottomlessBox x={x} y={y} width={boxWidth} height={boxHeight} />
    </Group>
  );
}

/** Çentik — alt kenarda basamak çıkıntısı (tasarım satır 262, zemin beyaz). */
function NotchMark({ body, width, height }: ShapeProps) {
  const boxWidth = width * RATIOS.notch.width;
  const boxHeight = height * RATIOS.notch.height;
  const x = body.right - width * RATIOS.notch.right - boxWidth;
  const y = body.bottom - boxHeight;

  return (
    <Group>
      <Rect x={x} y={y} width={boxWidth} height={boxHeight} color={SKIA_COLORS.markNotchFill} />
      <BottomlessBox x={x} y={y} width={boxWidth} height={boxHeight} />
    </Group>
  );
}

/**
 * Alt kenarı olmayan kutu — hem kalorifer payı hem çentik böyle çiziliyor
 * (`border-bottom:none`): kutunun alt çizgisi zaten pencerenin alt kenarı,
 * ikinci kez çizilirse kalın görünür.
 */
function BottomlessBox({ x, y, width, height }: { x: number; y: number; width: number; height: number }) {
  const path = Skia.Path.Make();
  path.moveTo(x, y + height);
  path.lineTo(x, y);
  path.lineTo(x + width, y);
  path.lineTo(x + width, y + height);

  return <Path path={path} style="stroke" strokeWidth={STROKE} color={SKIA_COLORS.frame} />;
}

/** Eşik — alt kenarda ince taralı şerit (tasarım satır 265). */
function SillMark({ body, width, height }: ShapeProps) {
  const stripHeight = height * RATIOS.sill.height;
  const dash = width * RATIOS.sill.dash;
  const gap = width * RATIOS.sill.gap;
  const y = body.bottom - stripHeight;

  const path = Skia.Path.Make();
  path.moveTo(body.left, y + stripHeight / 2);
  path.lineTo(body.right, y + stripHeight / 2);

  return (
    <Path path={path} style="stroke" strokeWidth={stripHeight} color={SKIA_COLORS.markSill} opacity={0.65}>
      <DashPathEffect intervals={[dash, gap]} />
    </Path>
  );
}
