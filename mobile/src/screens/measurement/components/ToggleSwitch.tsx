import { View } from 'react-native';

/**
 * Aç/kapa anahtarının görseli (iz + yuvarlak). Dokunma alanı ve etiket
 * çağıranın `Pressable` satırında durur: fon satırındaki "Rustik" ve "Perde
 * Ekle"deki "Boş camların hepsine" aynı görünümü paylaşır (§3j/3).
 */
export function ToggleSwitch({ on }: { on: boolean }) {
  return (
    <View className={on ? 'h-6 w-11 justify-center rounded-full bg-primary px-0.5' : 'h-6 w-11 justify-center rounded-full bg-line px-0.5'}>
      <View className={on ? 'h-5 w-5 self-end rounded-full bg-white' : 'h-5 w-5 self-start rounded-full bg-white'} />
    </View>
  );
}
