import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useKeyboardReveal } from '../../components/shared/useKeyboardReveal';
import { withBottomInset } from '../../theme/layout';
import { PhoneHeader } from './PhoneHeader';

interface PhoneSubPageProps {
  title: string;
  subtitle?: string;
  children: ReactNode;
  /** Başlığın sağındaki düğmeler. */
  actions?: ReactNode;
  /** Kaydırmanın dışında, altta duran düğmeler. */
  footer?: ReactNode;
}

/** Sekme çubuğu olmayan telefon sayfası: geri düğmeli başlık, kaydırılan gövde, klavyede görünür kalan alan. */
export function PhoneSubPage({ title, subtitle, children, actions, footer }: PhoneSubPageProps) {
  const router = useRouter();
  const { bottom } = useSafeAreaInsets();
  const { keyboardHeight, scrollProps } = useKeyboardReveal();
  const hasFooter = footer !== undefined && footer !== null && footer !== false;
  return (
    <View className="flex-1 bg-surface" style={{ paddingBottom: keyboardHeight }}>
      <PhoneHeader title={title} subtitle={subtitle} onBack={() => router.back()}>
        {actions}
      </PhoneHeader>
      <ScrollView
        {...scrollProps}
        style={{ flex: 1 }}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ gap: 10, padding: 16, paddingBottom: hasFooter ? 16 : withBottomInset(16, bottom) }}
      >
        {children}
      </ScrollView>
      {hasFooter && (
        <View className="gap-2 border-t border-line bg-white px-4 pt-3" style={{ paddingBottom: withBottomInset(12, bottom) }}>
          {footer}
        </View>
      )}
    </View>
  );
}
