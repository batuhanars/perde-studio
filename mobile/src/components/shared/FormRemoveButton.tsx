import { Pressable } from 'react-native';

import { TOUCH } from '../../theme/layout';
import { AppText } from '../ui/AppText';

/** Düzenleme formunun içindeki "Kaldır": satırında ⋮ menüsü olmayan (telefon) listeler için. */
export function FormRemoveButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Kaldır"
      className="items-center justify-center rounded-xl border border-danger-border bg-danger-bg"
      style={{ minHeight: TOUCH.buttonMin }}
    >
      <AppText className="font-sans-bold text-[16px] text-danger-fg">Kaldır</AppText>
    </Pressable>
  );
}
