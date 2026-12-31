import { useState } from 'react';

import { parseNum } from '@shared/domain/measurement';
import { AppText } from '../../../components/ui/AppText';
import { PHONE_MESSAGES } from '../../../lib/messages';
import { withCatalogMessage } from '../../../store/actionMessages';
import { useCatalogStore } from '../../../store/catalogStore';
import { BottomSheet } from '../BottomSheet';
import { PhoneButton } from '../PhoneButton';
import { PhoneTextField } from '../PhoneTextField';

/** Kumaş payı penceresi. Boş kaydetmek payı siler (`null`); `0` geçerli bir paydır. */
export function AllowanceSheet({ onClose, onSaved }: { onClose: () => void; onSaved?: () => void }) {
  const stored = useCatalogStore((state) => state.settings.fabricAllowanceCm);
  const [text, setText] = useState(stored === null ? '' : String(stored).replace('.', ','));
  const value = text.trim() === '' ? null : parseNum(text);
  // Pay hiç girilmemişken boş kaydedilecek bir şey yok.
  const valid = value !== null || (text.trim() === '' && stored !== null);

  function save() {
    if (!valid) return;
    withCatalogMessage('settings', PHONE_MESSAGES.allowanceSaved, () => useCatalogStore.getState().setFabricAllowance(value));
    onSaved?.();
    onClose();
  }

  return (
    <BottomSheet title="Kumaş Payı" onClose={onClose}>
      <PhoneTextField autoFocus={stored === null} label="Kesimde eklenen pay (cm)" value={text} onChangeText={setText} keyboardType="decimal-pad" />
      <AppText variant="subtitle">Pay bırakmıyorsanız 0 yazın.</AppText>
      <PhoneButton label="Kaydet" disabled={!valid} onPress={save} />
    </BottomSheet>
  );
}
