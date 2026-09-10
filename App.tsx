import './global.css';

import { StatusBar } from 'expo-status-bar';

import { OlcuScreen } from './src/screens/olcu/OlcuScreen';

// Faz 0'da tek üst-seviye ekran var (Ölçü Ekranı), bu yüzden navigasyon kurulmadı.
// Faz 1'de müşteri/sipariş ekranları gelince Expo Router açılacak; o zamana kadar
// "her üst-seviye ekran bir route" kuralını ihlal eden bir durum yok.
export default function App() {
  return (
    <>
      <StatusBar hidden />
      <OlcuScreen />
    </>
  );
}
