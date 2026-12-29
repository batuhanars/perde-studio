import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SHOWS_PHONE_LAYOUT } from '../../lib/deviceLayout';

/** Telefonda durum çubuğu görünür: bütün ekranlar (giriş dahil) onun altından başlar. Tablette hiçbir şey eklemez. */
export function PhoneTopInset({ children }: { children: ReactNode }) {
  const { top } = useSafeAreaInsets();
  if (!SHOWS_PHONE_LAYOUT) return <>{children}</>;
  return (
    <View className="flex-1 bg-white" style={{ paddingTop: top }}>
      {children}
    </View>
  );
}
