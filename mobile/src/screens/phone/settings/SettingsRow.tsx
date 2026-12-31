import type { ComponentProps, ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { TOUCH } from '../../../theme/layout';

interface SettingsRowProps {
  label: string;
  sub?: string;
  /** Sağdaki kısa özet. */
  value?: string | null;
  icon?: ComponentProps<typeof MaterialIcons>['name'];
  /** Verilmezse satır yalnız bilgi verir (salt okunur): ok çizilmez. */
  onPress?: () => void;
  danger?: boolean;
  disabled?: boolean;
}

export function SettingsRow({ label, sub, value, icon, onPress, danger = false, disabled = false }: SettingsRowProps) {
  const spoken = [label, value].filter(Boolean).join(', ');
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || onPress === undefined}
      accessibilityRole={onPress === undefined ? undefined : 'button'}
      accessibilityLabel={spoken}
      className={`flex-row items-center gap-3 border-b border-line-soft bg-white px-3 py-2 ${disabled ? 'opacity-40' : ''}`}
      style={{ minHeight: TOUCH.fieldHeight }}
    >
      {icon !== undefined && <MaterialIcons name={icon} size={22} className={danger ? 'text-danger-fg' : 'text-primary'} />}
      <View className="min-w-0 flex-1">
        <AppText className={`font-sans-semibold text-[16px] ${danger ? 'text-danger-fg' : ''}`}>{label}</AppText>
        {sub !== undefined && <AppText variant="subtitle">{sub}</AppText>}
      </View>
      {value != null && <AppText className="font-sans-semibold text-[15px] text-text-muted">{value}</AppText>}
      {onPress !== undefined && !danger && <MaterialIcons name="chevron-right" size={22} className="text-text-muted" />}
    </Pressable>
  );
}

export function SettingsGroup({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View className="gap-1.5">
      <AppText variant="label">{title}</AppText>
      <View className="overflow-hidden rounded-[14px] border border-line-soft bg-white">{children}</View>
    </View>
  );
}
