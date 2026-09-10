import './global.css';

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
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';

import { MeasurementScreen } from './src/screens/measurement/MeasurementScreen';

// Faz 0'da tek üst-seviye ekran var (Ölçü Ekranı), bu yüzden navigasyon kurulmadı.
// Faz 1'de müşteri/sipariş ekranları gelince Expo Router açılacak; o zamana kadar
// "her üst-seviye ekran bir route" kuralını ihlal eden bir durum yok.
export default function App() {
  // Gövde ağırlıkları (Barlow) + rakam ağırlıkları (Barlow Semi Condensed,
  // yalnız ölçü sayıları için — bkz. tailwind.config.js `font-num*`).
  // Fontlar yüklenmeden ekran render edilmez (contract §4): `useFonts` false
  // döndürdüğü sürece boş bir zemin gösterilir, `MeasurementScreen` hiç mount olmaz.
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
      <MeasurementScreen />
    </>
  );
}
