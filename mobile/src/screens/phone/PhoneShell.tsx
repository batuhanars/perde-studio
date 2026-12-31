import { usePathname, useRouter } from 'expo-router';
import { type ReactNode, useCallback, useEffect } from 'react';
import { BackHandler, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import { TOUCH } from '../../theme/layout';
import { SubscriptionStrip } from '../shell/SubscriptionStrip';
import { activePhoneTab, hidesTabBar, phoneBackTarget, PHONE_TABS } from './phoneTabs';

/**
 * Telefonun sekmeli kabuğu (tabletteki `AppShell`in karşılığı): abonelik şeridi, içerik, alt sekme çubuğu.
 * Sekme değişimi yığını sıfırlar; geçiş animasyonsuzdur.
 */
export function PhoneShell({ children }: { children: ReactNode }) {
  const { bottom } = useSafeAreaInsets();
  const router = useRouter();
  const pathname = usePathname();
  const active = activePhoneTab(pathname);

  const go = useCallback(
    (href: string) => {
      if (router.canDismiss()) router.dismissAll();
      router.replace(href as never);
    },
    [router]
  );

  useEffect(() => {
    const target = phoneBackTarget(active);
    if (target === null) return;
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      go(target);
      return true;
    });
    return () => subscription.remove();
  }, [active, go]);

  return (
    <View className="flex-1 bg-surface">
      <SubscriptionStrip />
      <View className="flex-1 overflow-hidden">{children}</View>
      {!hidesTabBar(pathname) && (
        <View className="flex-row border-t border-line bg-white" style={{ paddingBottom: bottom }}>
          {PHONE_TABS.map((tab) => {
            const selected = tab.key === active;
            return (
              <Pressable
                key={tab.key}
                onPress={() => !selected && go(tab.href)}
                accessibilityRole="tab"
                accessibilityState={{ selected }}
                accessibilityLabel={tab.label}
                className="flex-1 items-center justify-center px-0.5"
                style={{ minHeight: TOUCH.fieldHeight }}
              >
                <MaterialIcons name={tab.icon} size={22} className={selected ? 'text-primary' : 'text-text-muted'} />
                <AppText numberOfLines={1} className={`font-sans-bold text-[12px] ${selected ? 'text-primary' : 'text-text-muted'}`}>
                  {tab.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>
      )}
    </View>
  );
}
