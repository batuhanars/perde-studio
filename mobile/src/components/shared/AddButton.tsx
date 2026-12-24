import { Pressable } from 'react-native';

import { TOUCH } from '../../theme/layout';
import { AppText } from '../ui/AppText';
import { MaterialIcons } from '../ui/Icon';

interface AddButtonProps {
  label: string;
  onPress: () => void;
  /** Yanındaki kutuyla aynı boy için; verilmezse düğme yüksekliği. */
  height?: number;
}

/** "+ <label>" birincil düğmesi: eklediği listenin yanında durur (Yeni Müşteri, Yeni İş). */
export function AddButton({ label, onPress, height = TOUCH.buttonMin }: AddButtonProps) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="flex-row items-center justify-center gap-2 rounded-xl bg-primary px-6"
      style={{
        height,
        // Tasarımın düğme dili: altında 2px primary-dark gölge. NativeWind `className` shadow* token okuyamıyor, inline.
        shadowColor: '#11243B',
        shadowOffset: { width: 0, height: 2 },
        shadowOpacity: 1,
        shadowRadius: 0,
        elevation: 2,
      }}
    >
      <MaterialIcons name="add" size={20} className="text-white" />
      <AppText variant="body" className="font-sans-bold text-[17px] text-white">
        {label}
      </AppText>
    </Pressable>
  );
}
