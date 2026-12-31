import { useState } from 'react';

import { parseNum } from '@shared/domain/measurement';
import type { Order } from '@shared/domain/order';
import { formatDiscount, orderMoney } from '@shared/domain/orderSummary';
import { formatMoney } from '@shared/domain/pricing';
import { AppText } from '../../../components/ui/AppText';
import { MESSAGES } from '../../../lib/messages';
import { withOrderMessage } from '../../../store/actionMessages';
import { useMeasurementStore } from '../../../store/measurementStore';
import { BottomSheet } from '../BottomSheet';
import { PhoneButton } from '../PhoneButton';
import { PhoneTextField } from '../PhoneTextField';

/** İskonto penceresi (tabletin bölen kuralı ve store eylemi). Boş kaydetmek iskontoyu kaldırır. */
export function DiscountSheet({ order, onClose }: { order: Order; onClose: () => void }) {
  const stored = order.discountDivisor;
  const [text, setText] = useState(stored === null ? '' : String(stored).replace('.', ','));
  const blank = text.trim() === '';
  const divisor = blank ? null : parseNum(text);
  const valid = blank || (divisor !== null && divisor > 1);
  const hasOld = stored === null && (order.discount !== null || order.discountPercent !== null);
  const preview = blank || !valid ? null : orderMoney({ ...order, discount: null, discountPercent: null, discountDivisor: divisor });

  function save() {
    if (!valid) return;
    withOrderMessage(order.id, MESSAGES.discountSaved, () => useMeasurementStore.getState().setOrderDiscountDivisor(order.id, divisor));
    onClose();
  }

  return (
    <BottomSheet title="İskonto" onClose={onClose}>
      <PhoneTextField autoFocus label="İskonto (bölen)" value={text} onChangeText={setText} keyboardType="decimal-pad" />
      {!valid && (
        <AppText variant="subtitle" className="text-danger-fg">
          1&apos;den büyük bir sayı girin.
        </AppText>
      )}
      {preview !== null && (
        <AppText variant="subtitle">
          {`= ${formatDiscount(preview.discount)} · ${order.discountIncludesItems ? 'Genel Toplam' : 'Anlaşılan'} ${formatMoney(preview.agreed)}`}
        </AppText>
      )}
      <AppText variant="subtitle">
        {hasOld
          ? 'Bu işte eski bir iskonto var; bölen yazarsanız yerine geçer.'
          : 'İskonto böleni yazın (örn. 1,2). Boş bırakıp kaydederseniz iskonto kalkar.'}
      </AppText>
      <PhoneButton label="Kaydet" disabled={!valid} onPress={save} />
    </BottomSheet>
  );
}
