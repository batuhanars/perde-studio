import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { TOUCH } from '../../../theme/layout';

/** İş sayfasının başlıklı bölümü. */
export function JobSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-2">
      <AppText variant="label" className="font-sans-bold text-[12px] tracking-[0.1em] text-text-label">
        {title}
      </AppText>
      {children}
    </View>
  );
}

/** Dokununca bir sayfa ya da pencere açan satır. */
export function JobLinkRow({ label, hint, onPress }: { label: string; hint?: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="flex-row items-center gap-3 rounded-xl border border-line bg-white px-3.5 py-2"
      style={{ minHeight: TOUCH.buttonMin }}
    >
      <View className="flex-1">
        <AppText className="font-sans-bold text-[16px]">{label}</AppText>
        {hint !== undefined && <AppText variant="subtitle">{hint}</AppText>}
      </View>
      <MaterialIcons name="chevron-right" size={22} className="text-text-muted" />
    </Pressable>
  );
}
