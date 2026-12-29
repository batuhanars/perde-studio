import { useState } from 'react';
import { Pressable } from 'react-native';

import { MaterialIcons } from '../../components/ui/Icon';
import { TOUCH } from '../../theme/layout';
import { AccountSheet } from './account/AccountSheet';

/** Sekme sayfalarının sağ üstündeki dişli: hesap menüsünü açar. */
export function PhoneAccountButton() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel="Hesap menüsü"
        className="items-center justify-center rounded-xl border border-line-strong bg-white"
        style={{ width: TOUCH.closeButton, height: TOUCH.closeButton }}
      >
        <MaterialIcons name="settings" size={24} className="text-text-secondary" />
      </Pressable>
      {open && <AccountSheet onClose={() => setOpen(false)} />}
    </>
  );
}
