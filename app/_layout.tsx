import '../global.css';

import {
  Barlow_400Regular,
  Barlow_500Medium,
  Barlow_600SemiBold,
  Barlow_700Bold,
} from '@expo-google-fonts/barlow';
import {
  BarlowSemiCondensed_500Medium,
  BarlowSemiCondensed_600SemiBold,
  BarlowSemiCondensed_700Bold,
} from '@expo-google-fonts/barlow-semi-condensed';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';

/**
 * Kök layout — Tur 0'da `App.tsx`'ten taşındı (contract §5, Sipariş Akışı).
 * `expo-router/entry` artık `package.json`'daki `main`; bu dosya her route'un
 * ortak kabuğu.
 *
 * Font yükleme mantığı olduğu gibi taşındı: fontlar yüklenmeden HİÇBİR route
 * render edilmez (FAZ0 §4). `useFonts` false döndürdüğü sürece boş bir zemin
 * gösterilir, `<Stack>` hiç mount olmaz — Tur 1b'den beri birden çok route
 * (müşteri listesi/detayı, ölçü ekranı) var, kural hepsi için aynı.
 *
 * `headerShown: false`: Faz 0'da navigator yoktu, dolayısıyla varsayılan
 * başlık çubuğu da yoktu. Ölçü Ekranı'nın kendi `TopBar`'ı var; router'ın
 * kendi başlığı eklenirse görsel olarak davranış değişmiş olur — bu yüzden
 * kapatılıyor (contract §5: "hiçbir davranışı değişmez").
 */
export default function RootLayout() {
  const [fontsLoaded] = useFonts({
    Barlow_400Regular,
    Barlow_500Medium,
    Barlow_600SemiBold,
    Barlow_700Bold,
    BarlowSemiCondensed_500Medium,
    BarlowSemiCondensed_600SemiBold,
    BarlowSemiCondensed_700Bold,
  });

  if (!fontsLoaded) {
    return <View className="flex-1 bg-page" />;
  }

  return (
    <>
      <StatusBar hidden />
      <Stack screenOptions={{ headerShown: false }} />
    </>
  );
}
