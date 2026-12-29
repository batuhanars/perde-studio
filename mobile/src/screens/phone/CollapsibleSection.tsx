import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import { type SectionId, useSectionStore } from '../../store/sectionStore';
import { TOUCH } from '../../theme/layout';

interface CollapsibleSectionProps {
  id: SectionId;
  title: string;
  /** Kapalıyken de görünür; bilinmiyorsa verilmez. */
  count?: number;
  /** İçinde ilgilenilecek satır var: sayı kapalıyken de uyarı renginde. */
  urgent?: boolean;
  children: ReactNode;
}

/** Başlığına dokununca açılıp kapanan bölüm (`JobSection` başlığıyla aynı yazı). */
export function CollapsibleSection({ id, title, count, urgent = false, children }: CollapsibleSectionProps) {
  const open = useSectionStore((state) => !state.collapsed.includes(id));
  const toggle = useSectionStore((state) => state.toggle);
  return (
    <View>
      <Pressable
        onPress={() => toggle(id)}
        accessibilityRole="button"
        accessibilityLabel={count === undefined ? title : `${title}, ${count}`}
        accessibilityState={{ expanded: open }}
        className="flex-row items-center gap-2"
        style={{ minHeight: TOUCH.rowMin }}
      >
        <AppText variant="label" className="font-sans-bold text-[12px] tracking-[0.1em] text-text-label">
          {title}
        </AppText>
        {count !== undefined && count > 0 && (
          <View className={`min-w-[24px] items-center rounded-full px-1.5 py-0.5 ${urgent ? 'bg-eksik-bg' : 'bg-primary-light'}`}>
            <AppText className={`font-num-bold text-[13px] ${urgent ? 'text-eksik-dark' : 'text-primary'}`}>{count}</AppText>
          </View>
        )}
        <View className="flex-1" />
        <MaterialIcons name={open ? 'expand-less' : 'expand-more'} size={24} className="text-text-muted" />
      </Pressable>
      {open && children}
    </View>
  );
}
