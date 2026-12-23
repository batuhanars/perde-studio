import { Circle, DashPathEffect, Group, LinearGradient, Oval, Path, Rect, RoundedRect, Skia, vec } from '@shopify/react-native-skia';
import { useMemo } from 'react';

import { batchDrawOps, type DrawOp, type GradientStop } from '@shared/drawing/layerDetails';
import { EXCLUDED_DASH_DP, EXCLUDED_GAP_DP } from '@shared/drawing/patternGeometry';
import { SKIA_COLORS } from '../../../theme/skiaColors';

/**
 * Katman detaylarının Skia çevirisi (Teslim Revize M1). Şekil bilgisi YOK: `layerDetailOps`in
 * `DrawOp` listesini çizim öğelerine çevirir; PDF'teki karşılığı `detailOpsSvg`. Art arda aynı
 * stildeki çizgiler ve dolu daireler tek `Path`e toplanır (`batchDrawOps`).
 */
/** Opaklık yalnız verildiğinde prop olur; grubun opaklığıyla çarpılır. */
const alpha = (opacity: number | undefined) => (opacity === undefined ? {} : { opacity });

/** Kesikli kenar (dahil olmayan katman). */
const dashEffect = (dash: boolean | undefined) => (dash ? <DashPathEffect intervals={[EXCLUDED_DASH_DP, EXCLUDED_GAP_DP]} /> : null);

/** Durak rengi; saydamlık verildiyse `rgba`. */
function stopColor({ hex, opacity }: GradientStop): string {
  if (opacity === undefined) return hex;
  const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
  return `rgba(${r}, ${g}, ${b}, ${opacity})`;
}

function pathOf(paths: readonly (readonly { x: number; y: number }[])[], closed: boolean) {
  const path = Skia.Path.Make();
  for (const points of paths) {
    path.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) path.lineTo(points[i].x, points[i].y);
    if (closed) path.close();
  }
  return path;
}

export function DetailOps({ ops }: { ops: readonly DrawOp[] }) {
  const batches = useMemo(() => batchDrawOps(ops), [ops]);
  if (batches.length === 0) return null;
  return (
    <Group>
      {batches.map((batch, index) => {
        if (batch.kind === 'strokes') {
          return (
            <Path key={index} path={pathOf(batch.paths, false)} color={batch.hex ?? SKIA_COLORS[batch.color]} style="stroke" strokeWidth={batch.width} {...alpha(batch.opacity)}>
              {dashEffect(batch.dash)}
            </Path>
          );
        }
        if (batch.kind === 'polygons') return <Path key={index} path={pathOf(batch.paths, true)} color={batch.hex} {...alpha(batch.opacity)} />;
        if (batch.kind === 'dots') {
          const path = Skia.Path.Make();
          for (const circle of batch.circles) path.addCircle(circle.center.x, circle.center.y, circle.radius);
          return <Path key={index} path={path} color={SKIA_COLORS[batch.color]} />;
        }
        const op = batch.op;
        if (op.op === 'gradient') {
          const Shape = op.radius === undefined ? Rect : RoundedRect;
          const extra = op.radius === undefined ? {} : { r: op.radius };
          const end = op.direction === 'horizontal' ? vec(op.x + op.width, op.y) : vec(op.x, op.y + op.height);
          return (
            <Shape key={index} x={op.x} y={op.y} width={op.width} height={op.height} {...extra}>
              <LinearGradient start={vec(op.x, op.y)} end={end} colors={op.stops.map(stopColor)} positions={op.stops.map((stop) => stop.offset)} />
            </Shape>
          );
        }
        if (op.op === 'rect') {
          const Shape = op.radius === undefined ? Rect : RoundedRect;
          const extra = op.radius === undefined ? {} : { r: op.radius };
          return (
            <Group key={index}>
              {(op.hex !== undefined || op.fill !== undefined) && (
                <Shape x={op.x} y={op.y} width={op.width} height={op.height} color={op.hex ?? SKIA_COLORS[op.fill!]} {...extra} {...alpha(op.opacity)} />
              )}
              {op.stroke !== undefined && (
                <Shape
                  x={op.x}
                  y={op.y}
                  width={op.width}
                  height={op.height}
                  color={SKIA_COLORS[op.stroke]}
                  style="stroke"
                  strokeWidth={op.strokeWidth ?? 1}
                  {...extra}
                  {...alpha(op.opacity)}
                >
                  {dashEffect(op.dash)}
                </Shape>
              )}
            </Group>
          );
        }
        if (op.op === 'circle') {
          return (
            <Group key={index}>
              {op.fill !== undefined && <Circle cx={op.center.x} cy={op.center.y} r={op.radius} color={SKIA_COLORS[op.fill]} />}
              {op.stroke !== undefined && (
                <Circle
                  cx={op.center.x}
                  cy={op.center.y}
                  r={op.radius}
                  color={SKIA_COLORS[op.stroke]}
                  style="stroke"
                  strokeWidth={op.strokeWidth ?? 1}
                />
              )}
            </Group>
          );
        }
        return (
          <Oval
            key={index}
            x={op.center.x - op.rx}
            y={op.center.y - op.ry}
            width={op.rx * 2}
            height={op.ry * 2}
            color={SKIA_COLORS[op.stroke]}
            style="stroke"
            strokeWidth={op.strokeWidth}
          />
        );
      })}
    </Group>
  );
}
