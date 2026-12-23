import { Circle, Group, Oval, Path, Rect, RoundedRect, Skia } from '@shopify/react-native-skia';

import { batchDrawOps, type DrawOp } from '@shared/drawing/layerDetails';
import { SKIA_COLORS } from '../../../theme/skiaColors';

/**
 * Katman detaylarının Skia çevirisi (Teslim Revize M1). Şekil bilgisi YOK: `layerDetailOps`in
 * `DrawOp` listesini çizim öğelerine çevirir; PDF'teki karşılığı `detailOpsSvg`. Art arda aynı
 * stildeki çizgiler ve dolu daireler tek `Path`e toplanır (`batchDrawOps`).
 */
/** Opaklık yalnız verildiğinde prop olur; grubun opaklığıyla çarpılır. */
const alpha = (opacity: number | undefined) => (opacity === undefined ? {} : { opacity });

export function DetailOps({ ops }: { ops: readonly DrawOp[] }) {
  if (ops.length === 0) return null;
  return (
    <Group>
      {batchDrawOps(ops).map((batch, index) => {
        if (batch.kind === 'strokes') {
          const path = Skia.Path.Make();
          for (const points of batch.paths) {
            path.moveTo(points[0].x, points[0].y);
            for (let i = 1; i < points.length; i += 1) path.lineTo(points[i].x, points[i].y);
          }
          return <Path key={index} path={path} color={batch.hex ?? SKIA_COLORS[batch.color]} style="stroke" strokeWidth={batch.width} {...alpha(batch.opacity)} />;
        }
        if (batch.kind === 'dots') {
          const path = Skia.Path.Make();
          for (const circle of batch.circles) path.addCircle(circle.center.x, circle.center.y, circle.radius);
          return <Path key={index} path={path} color={SKIA_COLORS[batch.color]} />;
        }
        const op = batch.op;
        if (op.op === 'rect') {
          const Shape = op.radius === undefined ? Rect : RoundedRect;
          const extra = op.radius === undefined ? {} : { r: op.radius };
          return (
            <Group key={index}>
              {op.fill !== undefined && (
                <Shape x={op.x} y={op.y} width={op.width} height={op.height} color={SKIA_COLORS[op.fill]} {...extra} {...alpha(op.opacity)} />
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
                />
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
