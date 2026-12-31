import { useState } from 'react';

import { priceToText } from '@shared/domain/catalog';
import { parseMoney } from '@shared/domain/measurement';
import type { Order } from '@shared/domain/order';
import { deliveryDateFromPicker } from '@shared/domain/orderSummary';
import { AppText } from '../../../components/ui/AppText';
import { MESSAGES } from '../../../lib/messages';
import { withOrderMessage } from '../../../store/actionMessages';
import { useMeasurementStore } from '../../../store/measurementStore';
import { DeliveryDateBox } from '../../summary/DeliveryDateBox';
import { PaymentMethodPicker } from '../../summary/PaymentMethodPicker';
import { BottomSheet } from '../BottomSheet';
import { PhoneButton } from '../PhoneButton';
import { PhoneTextField } from '../PhoneTextField';

/**
 * Kapora penceresi (tablet `DepositFormBox` kuralı ve store eylemi). Boş tutar kaporayı siler (`null`, `0` değil).
 * Eski kaporada gün boş kalır (iş tarihi sayılır); yenisinde bugün.
 */
export function DepositSheet({ order, onClose }: { order: Order; onClose: () => void }) {
  const [text, setText] = useState(() => priceToText(order.deposit));
  const [method, setMethod] = useState(order.depositMethod);
  const [day, setDay] = useState(() => order.depositOn ?? (order.deposit === null ? deliveryDateFromPicker(new Date()) : null));
  const amount = parseMoney(text);
  const valid = text.trim() === '' || amount !== null;

  function save() {
    if (!valid) return;
    withOrderMessage(order.id, MESSAGES.depositSaved, () => useMeasurementStore.getState().setOrderDeposit(order.id, amount, method, day ?? undefined));
    onClose();
  }

  return (
    <BottomSheet title="Alınan Kapora" onClose={onClose}>
      <PhoneTextField label="Tutar (TL)" value={text} onChangeText={setText} keyboardType="decimal-pad" />
      {valid ? (
        <AppText variant="subtitle">Boş bırakıp kaydederseniz kapora silinir.</AppText>
      ) : (
        <AppText variant="subtitle" className="text-danger-fg">
          Geçerli bir tutar girin (örn. 1.250,50).
        </AppText>
      )}
      <DeliveryDateBox label="Tarih" value={day} onChange={setDay} clearable={false} accessibilityLabel="Kapora tarihi" />
      <PaymentMethodPicker value={method} onChange={setMethod} />
      <PhoneButton label="Kaydet" disabled={!valid} onPress={save} />
    </BottomSheet>
  );
}
