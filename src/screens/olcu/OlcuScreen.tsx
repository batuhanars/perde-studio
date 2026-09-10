import { Canvas, Rect } from '@shopify/react-native-skia';
import { Text, View } from 'react-native';

/**
 * Ölçü Ekranı — Faz 0'ın tek ekranı.
 *
 * Şu an sadece iskelet doğrulaması: NativeWind stilleri uygulanıyor mu ve Skia
 * native modülü cihazda çiziyor mu. Gerçek tuval (şablon → genişlik parçaları →
 * parça başına yükseklik → ölçekli render) sonraki adımda gelecek.
 */
export function OlcuScreen() {
  return (
    <View className="flex-1 items-center justify-center gap-6 bg-page">
      <Text className="text-2xl text-primary">Perde — Ölçü Ekranı</Text>
      <Text className="text-sm text-text-muted">Faz 0 iskeleti</Text>

      <View className="h-24 w-40 overflow-hidden rounded-lg border border-primary-border bg-canvas">
        <Canvas style={{ flex: 1 }}>
          <Rect x={16} y={16} width={128} height={64} color="#0E7C73" />
        </Canvas>
      </View>
    </View>
  );
}
