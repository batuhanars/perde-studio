import type { ReactNode } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import { TOUCH } from '../../theme/layout';
import { SubscriptionStrip } from '../shell/SubscriptionStrip';

/**
 * Telefonun sekmeli kabuğu (tabletteki `AppShell`in karşılığı): abonelik şeridi, içerik, alt sekme çubuğu.
 * Olmayan sekme çizilmez; bu turda yalnız "İşler" var.
 */
export function PhoneShell({ children }: { children: ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  return (
    <View className="flex-1 bg-surface">
      <SubscriptionStrip />
      <View className="flex-1 overflow-hidden">{children}</View>
      <View className="flex-row border-t border-line bg-white" style={{ paddingBottom: bottom }}>
        <View
          className="flex-1 items-center justify-center"
          style={{ minHeight: TOUCH.fieldHeight }}
          accessible
          accessibilityRole="tab"
          accessibilityState={{ selected: true }}
        >
          <MaterialIcons name="assignment" size={22} className="text-primary" />
          <AppText className="font-sans-bold text-[13px] text-primary">İşler</AppText>
        </View>
      </View>
    </View>
  );
}
