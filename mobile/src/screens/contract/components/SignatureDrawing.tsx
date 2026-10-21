import { Canvas, Group, Path, Skia } from '@shopify/react-native-skia';
import { useMemo, useState } from 'react';
import { View, type LayoutChangeEvent } from 'react-native';

import { signatureToSvgPath, type Signature } from '../../../domain/signature';

/** Çizgi kalınlığı, görünür kutu pikseli cinsinden (ölçekten bağımsız, her kutuda aynı kalınlık). */
const STROKE_PX = 2.6;
/** İmzanın kutu kenarlarından bırakılan payı, kutunun kısa kenarına oranla. */
const PADDING_RATIO = 0.06;

interface SignatureDrawingProps {
  signature: Signature;
}

/**
 * Kaydedilmiş imzanın salt okunur çizimi (Sözleşme + İmza S-i). Yol dizgesi
 * `signatureToSvgPath`tan gelir (PDF'le aynı fonksiyon); görünür kutuya
 * `viewBox` mantığıyla sığdırılır: en-boy oranı korunur, yeniden örnekleme yok.
 * Kutu boyutu `onLayout`tan gelir (piksel sabiti yok).
 */
export function SignatureDrawing({ signature }: SignatureDrawingProps) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const path = useMemo(() => Skia.Path.MakeFromSVGString(signatureToSvgPath(signature)), [signature]);

  function handleLayout(event: LayoutChangeEvent) {
    const { width, height } = event.nativeEvent.layout;
    setSize((current) => (current.width === width && current.height === height ? current : { width, height }));
  }

  const pad = Math.min(size.width, size.height) * PADDING_RATIO;
  const scale = Math.min((size.width - 2 * pad) / signature.width, (size.height - 2 * pad) / signature.height);
  const translateX = (size.width - signature.width * scale) / 2;
  const translateY = (size.height - signature.height * scale) / 2;

  return (
    <View className="flex-1 self-stretch" onLayout={handleLayout} pointerEvents="none">
      {path !== null && size.width > 0 && scale > 0 && (
        <Canvas style={{ position: 'absolute', left: 0, top: 0, width: size.width, height: size.height }}>
          <Group transform={[{ translateX }, { translateY }, { scale }]}>
            <Path
              path={path}
              style="stroke"
              strokeWidth={STROKE_PX / scale}
              strokeCap="round"
              strokeJoin="round"
              color="#14201F"
            />
          </Group>
        </Canvas>
      )}
    </View>
  );
}
