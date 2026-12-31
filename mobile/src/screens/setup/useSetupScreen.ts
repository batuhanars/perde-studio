import { useFocusEffect, useRouter } from 'expo-router';
import { type RefObject, useCallback, useEffect, useRef } from 'react';
import { BackHandler, Keyboard, type ScrollView } from 'react-native';

import { useAuthStore } from '../../store/authStore';
import { useCatalogStore } from '../../store/catalogStore';
import type { SetupStep } from './setupSteps';
import { useSetup } from './useSetup';

export const QUESTION_STEPS: readonly SetupStep[] = ['pleat', 'allowance', 'product'];

/** Selamlamadaki ad: dükkân adı, yoksa firma adı. */
export function useSetupShopName(): string | null {
  const shopName = useCatalogStore((state) => state.settings.shopName);
  const companyName = useAuthStore((state) => state.status?.companyName ?? null);
  return shopName ?? companyName;
}

/** Kurulum ekranının telefon ve tablette ortak davranışı: adım değişimi, kapanış ve Android geri tuşu. */
export function useSetupScreen(flow: { step: SetupStep; back: () => boolean }, scrollRef: RefObject<ScrollView | null>) {
  const router = useRouter();
  const { dismiss } = useSetup();
  const { step } = flow;

  useEffect(() => {
    Keyboard.dismiss(); // önceki sorunun klavyesi yeni sayfayı örtmesin
    scrollRef.current?.scrollTo({ y: 0, animated: false });
  }, [step, scrollRef]);

  /** Kapanış: bu cihazda bu üyeye bir daha açılmaz. */
  function leave(then: () => void) {
    dismiss();
    then();
  }
  const close = () => leave(() => router.back());

  // Android geri tuşu önceki soruya döner; ilk sayfada "Şimdi Değil" demektir.
  const back = useRef(() => {});
  back.current = () => {
    if (!flow.back()) close();
  };
  useFocusEffect(
    useCallback(() => {
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        back.current();
        return true;
      });
      return () => subscription.remove();
    }, [])
  );

  /** Soru sayfasının sırası (1-3); hoş geldiniz ve sonuç sayfasında 0. */
  return { index: QUESTION_STEPS.indexOf(step) + 1, leave, close };
}
