import { Linking, Pressable } from 'react-native';

import { phoneCallUrl } from '@shared/domain/customer';
import { MaterialIcons } from '../../../components/ui/Icon';
import { TOUCH } from '../../../theme/layout';

/** Takvim satırının "ara" düğmesi. */
export function CallButton({ name, phone }: { name: string; phone: string }) {
  return (
    <Pressable
      onPress={() => Linking.openURL(phoneCallUrl(phone)).catch((error: unknown) => console.warn('Bağlantı açılamadı', error))}
      accessibilityRole="button"
      accessibilityLabel={`${name}, ara`}
      className="items-center justify-center rounded-xl border-[1.5px] border-line-strong bg-white"
      style={{ width: TOUCH.rowMin, height: TOUCH.rowMin }}
    >
      <MaterialIcons name="call" size={20} className="text-primary" />
    </Pressable>
  );
}
