import { Pressable } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { TOUCH } from '../../../theme/layout';

interface CustomerGroupHeaderProps {
  /** "Devam eden · 6" */
  text: string;
  open: boolean;
  onPress: () => void;
}

/** Müşteri grubu başlığı (Müşteri Gruplama §2): bütün satır dokunulur, grubu açar / kapatır. */
export function CustomerGroupHeader({ text, open, onPress }: CustomerGroupHeaderProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={text}
      accessibilityState={{ expanded: open }}
      className="flex-row items-center justify-between border-b border-line"
      style={{ minHeight: TOUCH.rowMin }}
    >
      <AppText variant="label" className="font-sans-bold">
        {text}
      </AppText>
      <MaterialIcons name={open ? 'expand-less' : 'expand-more'} size={22} className="text-text-secondary" />
    </Pressable>
  );
}
