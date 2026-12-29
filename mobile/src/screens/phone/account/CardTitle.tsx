import { View } from 'react-native';

import { ActionIcon, type ActionName } from '../../../components/ui/actionIcons';
import { AppText } from '../../../components/ui/AppText';

/** Hesap menüsündeki kartın ikonlu başlığı. */
export function CardTitle({ icon, children }: { icon: ActionName; children: string }) {
  return (
    <View className="flex-row items-center gap-2">
      <ActionIcon action={icon} size={20} className="text-primary" />
      <AppText variant="title">{children}</AppText>
    </View>
  );
}
