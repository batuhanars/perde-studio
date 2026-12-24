import { Canvas, Group, Rect } from '@shopify/react-native-skia';
import { useMemo, useState } from 'react';
import { View } from 'react-native';

import { type LayerPreview, layerPreview, PREVIEW_FRAME_STROKE_DP } from '@shared/drawing/layerPreview';
import { type ProductSample, productSamplePreview, SAMPLE_AREA } from '@shared/drawing/productSample';
import type { ProductLayer, Window } from '@shared/domain/types';
import { useCatalogStore } from '../../../store/catalogStore';
import { SKIA_COLORS } from '../../../theme/skiaColors';
import { ProductLayerShapes } from './ProductLayerShapes';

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
          <PreviewScene preview={preview} />
        </Canvas>
      )}
    </View>
  );
}

/** Ürün türünün küçük örneği (Ürün Ekle kartları): sabit alanda çizilir, istenen boya ölçeklenir; çizgiler de küçülür. */
export function ProductSampleCanvas({ sample, height }: { sample: ProductSample; height: number }) {
  const preview = useMemo(() => productSamplePreview(sample), [sample]);
  const scale = height / SAMPLE_AREA.height;
  return (
    <View pointerEvents="none" importantForAccessibility="no-hide-descendants">
      <Canvas style={{ width: SAMPLE_AREA.width * scale, height }}>
        <Group transform={[{ scale }]}>
          <PreviewScene preview={preview} />
        </Group>
      </Canvas>
    </View>
  );
}

function PreviewScene({ preview: { placements, body, framed } }: { preview: LayerPreview }) {
  return (
    <Group>
      <ProductLayerShapes placements={placements} body={body} />
      {framed && (
        <Rect
          x={body.left}
          y={body.top}
          width={body.right - body.left}
          height={body.bottom - body.top}
          color={SKIA_COLORS.frame}
          style="stroke"
          strokeWidth={PREVIEW_FRAME_STROKE_DP}
        />
      )}
    </Group>
  );
}
