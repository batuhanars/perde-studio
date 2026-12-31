import { useRouter } from 'expo-router';
import { Pressable } from 'react-native';

import { MaterialIcons } from '../../components/ui/Icon';
import { TOUCH } from '../../theme/layout';
import { SETTINGS_HREF } from './phoneTabs';

/** Sekme sayfalarının sağ üstündeki dişli: Ayarlar sayfasını açar. */
export function PhoneAccountButton() {
  const router = useRouter();
  return (
    <Pressable
      onPress={() => router.push(SETTINGS_HREF)}
      accessibilityRole="button"
      accessibilityLabel="Ayarlar"
      className="items-center justify-center rounded-xl border border-line-strong bg-white"
      style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
    >
      <MaterialIcons name="settings" size={24} className="text-text-secondary" />
    </Pressable>
  );
}
