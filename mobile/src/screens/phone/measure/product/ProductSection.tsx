import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '../../../../components/ui/AppText';
import { MaterialIcons } from '../../../../components/ui/Icon';
import { TOUCH } from '../../../../theme/layout';

interface ProductSectionProps {
  title: string;
  summary: string;
  open?: boolean;
  /** Açılmaz, başka sayfaya götürür. */
  link?: boolean;
  attention?: boolean;
  onToggle: () => void;
  children?: ReactNode;
}

/** Ürün sayfasının satırı: kapalıyken özeti görünür, dokununca açılır. */
export function ProductSection({ title, summary, open = false, link = false, attention = false, onToggle, children }: ProductSectionProps) {
  return (
    <View className="border-b border-line">
      <Pressable
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityLabel={title}
        accessibilityState={link ? {} : { expanded: open }}
        className="flex-row items-center gap-3 py-2"
        style={{ minHeight: TOUCH.buttonMax }}
      >
        <AppText className="font-sans-bold text-[16px]">{title}</AppText>
        <AppText className={`min-w-0 flex-1 text-right font-sans-medium text-[14px] ${attention ? 'text-eksik-text' : 'text-text-muted'}`}>
          {open ? '' : summary}
        </AppText>
        <MaterialIcons name={open ? 'expand-more' : 'chevron-right'} size={22} className="text-text-muted" />
      </Pressable>
      {open && <View className="gap-3 pb-4">{children}</View>}
    </View>
  );
}
