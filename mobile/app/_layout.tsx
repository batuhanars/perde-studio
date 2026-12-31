/*! Perde Studio | Copyright (c) 2026 Batuhan Arslan. Tüm hakları saklıdır. | https://perdestudio.com.tr */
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
import { randomUUID } from 'expo-crypto';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { AlertHost } from '../src/components/shared/AlertHost';
import { MessageHost } from '../src/components/shared/MessageHost';
import { AppText } from '../src/components/ui/AppText';
import { configureIdGenerator } from '@shared/lib/id';
import { SHOWS_PHONE_LAYOUT } from '../src/lib/deviceLayout';
import { usePushSync } from '../src/notifications/usePushSync';
import { useReminderSync } from '../src/notifications/useReminderSync';
import { useReminderTap } from '../src/notifications/useReminderTap';
import { usePersistenceGate } from '../src/persistence/usePersistenceGate';
import { AuthGate } from '../src/screens/auth/AuthGate';
import { lockPhonePortrait } from '../src/screens/phone/lockPortrait';
import { PhoneTopInset } from '../src/screens/phone/PhoneTopInset';
import { TappedNoticePanel } from '../src/screens/notifications/TappedNoticePanel';
import { AppUpdateBanner } from '../src/screens/update/AppUpdateBanner';
import { SCREEN_BACKGROUND } from '../src/theme/screenBackground';

// Kimlik üreticisi (Web S1 §2): store/ekran çalışmadan önce, modül yüklenirken kaydedilir.
configureIdGenerator(randomUUID);

// Açılış logosu, kayıtlar ve yazı tipleri hazır olana kadar ekranda kalır (boş kare görünmez).
void SplashScreen.preventAutoHideAsync();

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
 * Kalıcılık kapısı (`usePersistenceGate`) da aynı kuralla: veri yüklenip
 * hydrate edilene kadar `<Stack>` mount edilmez (Kalıcılık contract §6a).
 *
 * Giriş kapısı (`AuthGate`, Kimlik K2): `<Stack>`'i sarar; derleme anahtarı kapalıyken
 * çocukları olduğu gibi döner (bugünkü davranış).
 *
 * `headerShown: false`: Faz 0'da navigator yoktu, dolayısıyla varsayılan
 * başlık çubuğu da yoktu. Ölçü Ekranı'nın kendi `TopBar`'ı var; router'ın
 * kendi başlığı eklenirse görsel olarak davranış değişmiş olur — bu yüzden
 * kapatılıyor (contract §5: "hiçbir davranışı değişmez").
 *
 * **`SafeAreaProvider` TEK burada mount edilir** (contract §12a: alt güvenli
 * alan inset'i tek yerden uygulansın). `react-native-safe-area-context`
 * zaten bağımlılıktaydı (`~5.6.0`), hiç kullanılmıyordu — `edgeToEdgeEnabled`
 * (`android/gradle.properties`) yüzünden uygulama ekranın tamamını kaplıyor
 * ve sistem gezinme çubuğunun altında kalan payı kendisi uygulamak zorunda.
 * Ağacın en kökünde durur ki `useSafeAreaInsets` HER route'ta (müşteri rail'i,
 * ölçü ekranı, Hızlı Ölçü) çalışsın — her ekran kendi dibe değen ögesine
 * `theme/layout.ts`teki tek `withBottomInset` fonksiyonuyla uygular, kendi
 * başına bir Provider açmaz.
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
  const gate = usePersistenceGate();
  // Teslim bildirimleri (Teslim Revize AK): kalıcılık kapısı ve fontlar hazır olunca kurulur/dinlenir.
  const ready = fontsLoaded && gate === 'ready';
  useReminderSync(ready);
  useReminderTap(ready);
  usePushSync(ready);
  useEffect(lockPhonePortrait, []);
  const showsContent = ready || typeof gate === 'object';
  useEffect(() => {
    if (showsContent) void SplashScreen.hideAsync();
  }, [showsContent]);

  if (typeof gate === 'object') {
    // Kalıcılık kapısı (Kalıcılık contract K10, §6a): veritabanı açılamazsa
    // store'lar BOŞ başlatılmaz — boş liste gören usta "her şey silindi" sanır.
    // Fontlar henüz yüklenmemiş olabilir: yazı sistem fontuyla çıkar, sorun değil.
    return (
      <SafeAreaProvider>
        <View className="flex-1 items-center justify-center bg-page px-8">
          <AppText variant="title">Kayıtlar açılamadı.</AppText>
          <AppText variant="subtitle" className="mt-3 text-center text-xs">
            {gate.error instanceof Error ? gate.error.message : String(gate.error)}
          </AppText>
        </View>
      </SafeAreaProvider>
    );
  }

  if (!fontsLoaded || gate !== 'ready') {
    return (
      <SafeAreaProvider>
        <View className="flex-1 bg-page" />
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      {/* Tablet tam ekran; telefonda durum çubuğu görünür. */}
      {SHOWS_PHONE_LAYOUT ? <StatusBar style="dark" /> : <StatusBar hidden />}
      <PhoneTopInset>
        <View className="flex-1">
          {/* Güncelleme bandı (Senkron K5): kabuğun üstünde, her ekranda; giriş anahtarından bağımsız. */}
          <AppUpdateBanner />
          <View className="flex-1">
            <AuthGate>
              <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: SCREEN_BACKGROUND } }} />
              <TappedNoticePanel />
            </AuthGate>
          </View>
        </View>
      </PhoneTopInset>
      <MessageHost />
      <AlertHost />
    </SafeAreaProvider>
  );
}
