import { useState } from 'react';

import type { Order } from '@shared/domain/order';
import { DISCOUNT_CLEAR_HINT, discountKindInfo, discountPreview, discountText, initialDiscountKind, readDiscountText, type DiscountKind } from '@shared/domain/orderDiscount';
import { AppText } from '../../../components/ui/AppText';
import { MESSAGES } from '../../../lib/messages';
import { withOrderMessage } from '../../../store/actionMessages';
import { useMeasurementStore } from '../../../store/measurementStore';
import { DiscountKindPicker } from '../../summary/DiscountKindPicker';
import { BottomSheet } from '../BottomSheet';
import { PhoneButton } from '../PhoneButton';
import { PhoneTextField } from '../PhoneTextField';

/** İskonto penceresi (tablet `DiscountFormBox` kuralı ve store eylemi). Boş kaydetmek iskontoyu kaldırır. */
export function DiscountSheet({ order, onClose }: { order: Order; onClose: () => void }) {
  const [kind, setKind] = useState(() => initialDiscountKind(order, useMeasurementStore.getState().orders));
  const [text, setText] = useState(() => discountText(order, kind));
  const info = discountKindInfo(kind);
  const { value, valid } = readDiscountText(kind, text);
  const preview = valid ? discountPreview(order, kind, value) : null;

  function selectKind(next: DiscountKind) {
    setKind(next);
    setText(discountText(order, next));
  }

  function save() {
    if (!valid) return;
    withOrderMessage(order.id, MESSAGES.discountSaved, () => useMeasurementStore.getState().setOrderDiscount(order.id, kind, value));
    onClose();
  }

  return (
    <BottomSheet title="İskonto" onClose={onClose}>
      <DiscountKindPicker value={kind} onChange={selectKind} />
      <PhoneTextField autoFocus label={info.fieldLabel} value={text} onChangeText={setText} keyboardType="decimal-pad" />
      {valid ? (
        <AppText variant="subtitle">{preview ?? `${info.hint} ${DISCOUNT_CLEAR_HINT}`}</AppText>
      ) : (
        <AppText variant="subtitle" className="text-danger-fg">
          {info.errorText}
        </AppText>
      )}
      <PhoneButton label="Kaydet" disabled={!valid} onPress={save} />
    </BottomSheet>
  );
}
