import type { ComponentProps } from 'react';
import { Pressable } from 'react-native';

import { MaterialIcons } from '../../components/ui/Icon';
import { TOUCH } from '../../theme/layout';

interface HeaderActionProps {
  icon: ComponentProps<typeof MaterialIcons>['name'];
  /** Yalnız ikon görünür; ekran okuyucu bunu okur. */
  label: string;
  danger?: boolean;
  onPress: () => void;
}

/** Telefon başlığının sağındaki çerçeveli ikon düğmesi (Sil, Düzenle). */
export function HeaderAction({ icon, label, danger = false, onPress }: HeaderActionProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className={`items-center justify-center rounded-xl border bg-white ${danger ? 'border-danger-border' : 'border-line-strong'}`}
      style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
    >
      <MaterialIcons name={icon} size={22} className={danger ? 'text-danger-fg' : 'text-text-secondary'} />
    </Pressable>
  );
}
