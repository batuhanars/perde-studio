import { useState } from 'react';

import { priceToText } from '@shared/domain/catalog';
import { parseMoney } from '@shared/domain/measurement';
import type { OrderPayment } from '@shared/domain/order';
import { deliveryDateFromPicker } from '@shared/domain/orderSummary';
import { AppAlert } from '../../../store/alertStore';
import { MESSAGES } from '../../../lib/messages';
import { withOrderMessage } from '../../../store/actionMessages';
import { AppText } from '../../../components/ui/AppText';
import { useMeasurementStore } from '../../../store/measurementStore';
import { DeliveryDateBox } from '../../summary/DeliveryDateBox';
import { canSavePayment, initialPaymentDraft } from '../../summary/paymentFormDraft';
import { PaymentMethodPicker } from '../../summary/PaymentMethodPicker';
import { BottomSheet } from '../BottomSheet';
import { PhoneButton } from '../PhoneButton';
import { PhoneTextField } from '../PhoneTextField';

interface PaymentSheetProps {
  orderId: string;
  /** Düzeltilen ödeme; `null` ise yeni ödeme. */
  payment: OrderPayment | null;
  onClose: () => void;
}

/**
 * Ödeme penceresi (tablet `PaymentFormBox` kuralı ve store eylemleri). Tabletin yüzen tuş takımı telefona sığmadığından
 * tutar sistem klavyesiyle yazılır (panelin telefon ekranı gibi).
 */
export function PaymentSheet({ orderId, payment, onClose }: PaymentSheetProps) {
  const [initial] = useState(() => initialPaymentDraft(payment, deliveryDateFromPicker(new Date())));
  const [text, setText] = useState(() => (initial.amount === null ? '' : priceToText(initial.amount)));
  const [paidOn, setPaidOn] = useState(initial.paidOn);
  const [method, setMethod] = useState(initial.method);
  const draft = { amount: parseMoney(text), paidOn, method };

  function save() {
    if (!canSavePayment(draft) || draft.amount === null) return;
    const store = useMeasurementStore.getState();
    const amount = draft.amount;
    if (payment === null) withOrderMessage(orderId, MESSAGES.paymentAdded, () => store.addOrderPayment(orderId, amount, paidOn, method));
    else withOrderMessage(orderId, MESSAGES.paymentSaved, () => store.updateOrderPayment(orderId, payment.id, { amount, paidOn, method }));
    onClose();
  }

  function confirmRemove(id: string) {
    AppAlert.alert('Ödeme silinsin mi?', 'Ödeme satırı kalkar, Kalan buna göre artar.', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () => {
          withOrderMessage(orderId, MESSAGES.paymentDeleted, () => useMeasurementStore.getState().removeOrderPayment(orderId, id));
          onClose();
        },
      },
    ]);
  }

  return (
    <BottomSheet title={payment === null ? 'Ödeme Ekle' : 'Ödeme'} onClose={onClose}>
      <PhoneTextField label="Tutar (TL)" value={text} onChangeText={setText} keyboardType="decimal-pad" />
      {text.trim() !== '' && draft.amount === null && (
        <AppText variant="subtitle" className="text-danger-fg">
          Geçerli bir tutar girin (örn. 1.250,50).
        </AppText>
      )}
      <DeliveryDateBox
        label="Tarih"
        value={paidOn}
        onChange={(stored) => stored !== null && setPaidOn(stored)}
        clearable={false}
        accessibilityLabel="Ödeme tarihi"
      />
      <PaymentMethodPicker value={method} onChange={setMethod} />
      <PhoneButton label="Kaydet" disabled={!canSavePayment(draft)} onPress={save} />
      {payment !== null && <PhoneButton label="Ödemeyi Sil" tone="danger" onPress={() => confirmRemove(payment.id)} />}
    </BottomSheet>
  );
}
