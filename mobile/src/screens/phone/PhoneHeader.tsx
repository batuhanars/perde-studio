import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import { TOUCH } from '../../theme/layout';
import { PhoneAccountButton } from './PhoneAccountButton';
import { PhoneBell } from './PhoneBell';

interface PhoneHeaderProps {
  title: string;
  subtitle?: string;
  /** Verilirse solda geri düğmesi durur; zil ve dişli çizilmez (sekme dışı sayfa). */
  onBack?: () => void;
  /** Başlığın sağındaki düğmeler. */
  children?: ReactNode;
}

/** Telefon sayfalarının başlığı; sekme sayfalarında sağ üstte zil ve dişli. */
export function PhoneHeader({ title, subtitle, onBack, children }: PhoneHeaderProps) {
  return (
    <View className="flex-row items-center gap-2 px-4 pb-2 pt-3" style={{ minHeight: TOUCH.buttonMin }}>
      {onBack !== undefined && (
        <Pressable
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Geri"
          className="items-center justify-center rounded-xl border border-line-strong bg-white"
          style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
        >
          <MaterialIcons name="arrow-back" size={22} className="text-text-secondary" />
        </Pressable>
      )}
      <View className="flex-1">
        <AppText variant="title" className="text-[24px]">
          {title}
        </AppText>
        {subtitle !== undefined && subtitle !== '' && <AppText variant="subtitle">{subtitle}</AppText>}
      </View>
      {children}
      {onBack === undefined && (
        <>
          <PhoneBell />
          <PhoneAccountButton />
        </>
      )}
    </View>
  );
}
