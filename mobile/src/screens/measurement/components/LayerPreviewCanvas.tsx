import { Canvas, Rect } from '@shopify/react-native-skia';
import { useState } from 'react';
import { View } from 'react-native';

import { layerPreview } from '@shared/drawing/layerPreview';
import type { ProductLayer, Window } from '@shared/domain/types';
import { useCatalogStore } from '../../../store/catalogStore';
import { SKIA_COLORS } from '../../../theme/skiaColors';
import { ProductLayerShapes } from './ProductLayerShapes';

const WINDOW_STROKE_DP = 1.5;

interface LayerPreviewCanvasProps {
  win: Window;
  layer: ProductLayer;
}

/**
 * Tek perdenin canlı önizlemesi (Teslim BR). Tuvaldeki çizici (`ProductLayerShapes`) kullanılır; katman her render'da
 * `win`den geldiği için seçenek değişince çizim de değişir. Bulunduğu kutuyu doldurur, dokunuş almaz.
 */
export function LayerPreviewCanvas({ win, layer }: LayerPreviewCanvasProps) {
  const [area, setArea] = useState({ width: 0, height: 0 });
  const ribbonSpacingCm = useCatalogStore((state) => state.settings.ribbonSpacingCm);
  const preview = layerPreview(win, layer, area, ribbonSpacingCm);
  const framed = preview !== null && preview.placements.some((placement) => placement.shape === 'panel');

  return (
    <View
      pointerEvents="none"
      importantForAccessibility="no-hide-descendants"
      className="flex-1"
      onLayout={(event) => {
        const { width, height } = event.nativeEvent.layout;
        setArea((previous) => (previous.width === width && previous.height === height ? previous : { width, height }));
      }}
    >
      {preview !== null && (
        <Canvas style={{ flex: 1 }}>
          <ProductLayerShapes placements={preview.placements} body={preview.body} />
          {/* Kumaş perdede pencere hattı: fonun hangi yanda durduğu görünsün. */}
          {framed && (
            <Rect
              x={preview.body.left}
              y={preview.body.top}
              width={preview.body.right - preview.body.left}
              height={preview.body.bottom - preview.body.top}
              color={SKIA_COLORS.frame}
              style="stroke"
              strokeWidth={WINDOW_STROKE_DP}
            />
          )}
        </Canvas>
      )}
    </View>
  );
}
