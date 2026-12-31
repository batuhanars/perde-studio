import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { AppAlert } from '../../store/alertStore';
import { MESSAGES } from '../../lib/messages';
import { withOrderMessage } from '../../store/actionMessages';
import { FormModal } from '../../components/shared/FormModal';
import type { Rect } from '../../components/shared/keypadPosition';
import { NumericKeypad } from '../../components/shared/NumericKeypad';
import { AppText } from '../../components/ui/AppText';
import type { OrderPayment } from '@shared/domain/order';
import { deliveryDateFromPicker } from '@shared/domain/orderSummary';
import { formatMoney } from '@shared/domain/pricing';
import { useMeasurementStore } from '../../store/measurementStore';
import { TOUCH } from '../../theme/layout';
import { DeliveryDateBox } from './DeliveryDateBox';
import { canSavePayment, initialPaymentDraft, type PaymentDraft } from './paymentFormDraft';
import { PaymentMethodPicker } from './PaymentMethodPicker';

interface PaymentFormBoxProps {
  orderId: string;
  /** Düzenlenen ödeme; `null` ve `creating` değilse kutu kapalı. */
  payment: OrderPayment | null;
  /** Yeni ödeme kipi (`+ Ödeme Ekle`): tutar boş + tuş takımı açık, tarih bugün, tür boş, "Ödemeyi Sil" yok. */
  creating?: boolean;
  onClose: () => void;
}

/**
 * Ödeme penceresi (Teslim Revize AR, AU): Tutar (birimsiz tuş takımı, `Ödeme (TL)`), Tarih (teslim tarihindeki
 * `DeliveryDateBox`, temizlenemez), Ödeme Türü (zorunlu değil, `PaymentMethodPicker`). İki kip:
 * düzeltme (taslak ödemeden, altta onaylı "Ödemeyi Sil") ve yeni ödeme (`creating`: başlık "Ödeme Ekle", tutar boş ve
 * tuş takımı kendiliğinden açık, tarih bugün, silme yok; Vazgeç hiçbir şey eklemez). Kaydet alanları birlikte yazar.
 * Kilitli siparişte de çalışır (kapora gibi).
 */
export function PaymentFormBox({ orderId, payment, creating = false, onClose }: PaymentFormBoxProps) {
  const addOrderPayment = useMeasurementStore((state) => state.addOrderPayment);
  const updateOrderPayment = useMeasurementStore((state) => state.updateOrderPayment);
  const removeOrderPayment = useMeasurementStore((state) => state.removeOrderPayment);

  const visible = payment !== null || creating;
  const [draft, setDraft] = useState<PaymentDraft>(() => initialPaymentDraft(null, ''));
  const [keypadRect, setKeypadRect] = useState<Rect | null>(null);
  const amountRef = useRef<View>(null);
  const autoOpenKeypad = useRef(false);

  // Pencere her açılışta (ve ödeme değişince) taslak doldurulur; yeni kipte tuş takımı alan yerleşince açılır.
  useEffect(() => {
    setDraft(initialPaymentDraft(payment, deliveryDateFromPicker(new Date())));
    setKeypadRect(null);
    autoOpenKeypad.current = payment === null && creating;
  }, [payment?.id, creating]);

  function openKeypad() {
    amountRef.current?.measureInWindow((x, y, width, height) => setKeypadRect({ x, y, width, height }));
  }

  function handleSave() {
    if (!canSavePayment(draft) || draft.amount === null) return;
    if (payment === null) {
      if (!creating) return;
      const { amount, paidOn, method } = draft;
      withOrderMessage(orderId, MESSAGES.paymentAdded, () => addOrderPayment(orderId, amount, paidOn, method));
    } else {
      const patch = { amount: draft.amount, paidOn: draft.paidOn, method: draft.method };
      withOrderMessage(orderId, MESSAGES.paymentSaved, () => updateOrderPayment(orderId, payment.id, patch));
    }
    onClose();
  }

  function confirmRemove() {
    if (payment === null) return;
    AppAlert.alert('Ödeme silinsin mi?', 'Ödeme satırı kalkar, Kalan buna göre artar.', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () => {
          withOrderMessage(orderId, MESSAGES.paymentDeleted, () => removeOrderPayment(orderId, payment.id));
          onClose();
        },
      },
    ]);
  }

  return (
    <>
      <FormModal
        visible={visible}
        title={payment === null ? 'Ödeme Ekle' : 'Ödeme'}
        onClose={onClose}
        onSave={handleSave}
        canSave={canSavePayment(draft)}
      >
        <View className="gap-1.5">
          <AppText variant="label">Tutar (TL)</AppText>
          <Pressable
            ref={amountRef}
            onPress={openKeypad}
            onLayout={() => {
              if (autoOpenKeypad.current) {
                autoOpenKeypad.current = false;
                openKeypad();
              }
            }}
            accessibilityLabel="Ödeme tutarı"
            className="justify-center rounded-xl border-[1.5px] border-line-strong bg-white px-4"
            style={{ height: TOUCH.fieldHeight }}
          >
            <AppText variant="measurement" className="font-num-bold text-[20px]" numberOfLines={1}>
              {draft.amount === null ? '—' : formatMoney(draft.amount)}
            </AppText>
          </Pressable>
        </View>

        <DeliveryDateBox
          label="Tarih"
          value={draft.paidOn}
          onChange={(stored) => {
            if (stored !== null) setDraft((current) => ({ ...current, paidOn: stored }));
          }}
          clearable={false}
          accessibilityLabel="Ödeme tarihi"
        />

        <PaymentMethodPicker value={draft.method} onChange={(method) => setDraft((current) => ({ ...current, method }))} />

        {payment !== null && (
          <Pressable
            onPress={confirmRemove}
            accessibilityLabel="Ödemeyi Sil"
            className="items-center justify-center rounded-xl border-[1.5px] border-line-strong bg-white"
            style={{ minHeight: TOUCH.buttonMin }}
          >
            <AppText variant="body" className="font-sans-bold text-base text-danger-fg">
              Ödemeyi Sil
            </AppText>
          </Pressable>
        )}
      </FormModal>

      {visible && keypadRect !== null && (
        <NumericKeypad
          fieldLabel="Ödeme (TL)"
          currentValue={draft.amount}
          fieldRect={keypadRect}
          unitSuffix="TL"
          min={0}
          minMessage="0'dan büyük olmalı"
          // "Sil" boşaltır (null): ödeme tutarsız olamaz, taslak değişmez.
          onSubmit={(value) => {
            if (value !== null && value > 0) setDraft((current) => ({ ...current, amount: value }));
          }}
          onClose={() => setKeypadRect(null)}
        />
      )}
    </>
  );
}
