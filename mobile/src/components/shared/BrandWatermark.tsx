import { useState } from "react";
import { Image, type LayoutChangeEvent, View } from "react-native";

import { BRAND_BADGE, watermarkSize } from "../../theme/layout";

/**
 * Silüetin rengi: `primary-dark` token'ı (`tailwind.config.js`, `#11243B`).
 * `tintColor` NativeWind sınıfıyla verilemediği için inline (AppRail'deki
 * renk sabitleriyle aynı gerekçe).
 */
const WATERMARK_TINT = "#11243B";

interface BrandWatermarkProps {
  /** Silüetin ALTINA ortalı konan boş ekran içeriği (metin, düğme). */
  children?: React.ReactNode;
  /** Kapsayıcı ölçümü başka yerde de gerekiyorsa (ör. `EmptyCanvasState`) buradan iletilir. */
  onLayout?: (event: LayoutChangeEvent) => void;
}

/**
 * Boş ekran filigranı (Marka Rozeti R2): soluk marka silüeti + altında boş
 * ekran içeriği. Boş durum bileşenleri kök `View`ları yerine bunu kullanır
 * (kopya yok); veri gelince boş durum bileşeni çizilmez, filigran da kaybolur.
 * Silüet dokunmayı engellemez, ekran okuyucuya kapalıdır. Boyut kapsayıcının
 * kısa kenarına oranlıdır (`BRAND_BADGE.watermarkSizeRatio`).
 */
export function BrandWatermark({ children, onLayout }: BrandWatermarkProps) {
  const [size, setSize] = useState(0);
  const [gap, setGap] = useState(0);

  const handleLayout = (event: LayoutChangeEvent) => {
    const { width, height } = event.nativeEvent.layout;
    setSize(watermarkSize(width, height));
    setGap(Math.min(width, height) * BRAND_BADGE.watermarkGapRatio);
    onLayout?.(event);
  };

  return (
    <View
      className="flex-1 items-center justify-center bg-surface"
      onLayout={handleLayout}
    >
      {size > 0 && (
        <View pointerEvents="none">
          <Image
            source={require("../../../assets/brand/badge-silhouette.png")}
            accessible={false}
            resizeMode="contain"
            style={{
              width: size,
              height: size,
              tintColor: WATERMARK_TINT,
              opacity: BRAND_BADGE.watermarkOpacity,
              marginBottom: gap,
            }}
          />
        </View>
      )}
      {children}
    </View>
  );
}
