import { useFocusEffect } from 'expo-router';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { AppState, Pressable, ScrollView, View } from 'react-native';

import { ForgotPinBox } from '../../components/shared/ForgotPinBox';
import { PinPad, pinCheckText } from '../../components/shared/PinPad';
import { AppText } from '../../components/ui/AppText';
import { useReportPinStore } from '../../store/reportPinStore';
import { ScreenTopBar } from '../shell/ScreenTopBar';

/**
 * Rapor kapısı (Teslim Revize BO): PIN konmuşsa her girişte ve uygulama arka plana gidip dönünce PIN ister.
 * Açılmadan `children` hiç kurulmaz: rakamlar ekranda bir an bile görünmez.
 */
export function ReportPinGate({ children }: { children: ReactNode }) {
  const status = useReportPinStore((state) => state.status);
  const load = useReportPinStore((state) => state.load);
  const verify = useReportPinStore((state) => state.verify);
  const [unlocked, setUnlocked] = useState(false);
  const [forgotOpen, setForgotOpen] = useState(false);

  useEffect(() => {
    void load();
  }, [load]);

  useFocusEffect(useCallback(() => () => setUnlocked(false), []));

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'background') setUnlocked(false);
    });
    return () => subscription.remove();
  }, []);

  if (status === 'off' || (status === 'on' && unlocked)) return <>{children}</>;

  return (
    <View className="flex-1">
      <ScreenTopBar title="Rapor" />
      {status === 'on' && (
        <ScrollView contentContainerClassName="flex-grow items-center justify-center gap-5 p-6">
          <PinPad
            title="Rapor için PIN girin"
            onComplete={async (pin) => {
              const result = await verify(pin);
              if (result === 'ok') setUnlocked(true);
              return pinCheckText(result);
            }}
          />
          <Pressable onPress={() => setForgotOpen(true)} accessibilityRole="link" accessibilityLabel="PIN’i unuttum" className="py-2" hitSlop={8}>
            <AppText variant="body" className="font-sans-semibold text-[15px] text-primary-dark">
              PIN’i unuttum
            </AppText>
          </Pressable>
        </ScrollView>
      )}
      {/* ScrollView dışında: içindeyken klavye açıkken kutudaki ilk dokunuşu yutuyordu. */}
      <ForgotPinBox visible={forgotOpen} onClose={() => setForgotOpen(false)} />
    </View>
  );
}
