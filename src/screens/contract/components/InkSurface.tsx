import { Canvas, Path } from '@shopify/react-native-skia';
import { useEffect, useState } from 'react';

import type { InkModel } from './inkModel';

interface InkSurfaceProps {
  ink: InkModel;
  width: number;
  height: number;
}

/**
 * Canlı çizgi yüzeyi (S-h): yalnız bu bileşen çizgi değiştikçe yeniden render
 * edilir (kare başına bir kez, `InkModel` sıkıştırır). Dokunma almaz; dokunmayı
 * üstündeki katman toplar.
 */
export function InkSurface({ ink, width, height }: InkSurfaceProps) {
  const [, setFrame] = useState(0);
  useEffect(() => ink.subscribe(() => setFrame((frame) => frame + 1)), [ink]);

  return (
    <Canvas style={{ position: 'absolute', left: 0, top: 0, width, height }} pointerEvents="none">
      <Path path={ink.path.copy()} style="stroke" strokeWidth={2.6} strokeCap="round" strokeJoin="round" color="#14201F" />
    </Canvas>
  );
}
