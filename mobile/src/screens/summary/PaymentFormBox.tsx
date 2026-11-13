import { useEffect, useRef, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';

import { FormModal } from '../../components/shared/FormModal';
import type { Rect } from '../../components/shared/keypadPosition';
import { NumericKeypad } from '../../components/shared/NumericKeypad';
import { AppText } from '../../components/ui/AppText';
import type { OrderPayment } from '../../domain/order';
import { formatMoney } from '../../domain/pricing';
import { useMeasurementStore } from '../../store/measurementStore';
import { TOUCH } from '../../theme/layout';
import { DeliveryDateBox } from './DeliveryDateBox';

interface PaymentFormBoxProps {
  orderId: string;
  /** Düzenlenen ödeme; `null` = kutu kapalı. */
  payment: OrderPayment | null;
  onClose: () => void;
}

/**
 * Ödeme düzeltme penceresi (Teslim Revize AR): Tutar (birimsiz tuş takımı, `Ödeme (TL)`), Tarih (teslim tarihindeki
 * `DeliveryDateBox`, temizlenemez), altta "Ödemeyi Sil" (onaylı). Kaydet tutarı ve tarihi birlikte yazar. Ödeme
 * kilitli siparişte de düzenlenir (kapora gibi). Yeni ödeme bu pencereden değil, tuş takımından eklenir (`MoneyCard`).
 */
export function PaymentFormBox({ orderId, payment, onClose }: PaymentFormBoxProps) {
  const updateOrderPayment = useMeasurementStore((state) => state.updateOrderPayment);
  const removeOrderPayment = useMeasurementStore((state) => state.removeOrderPayment);

  const [amount, setAmount] = useState<number | null>(null);
  const [paidOn, setPaidOn] = useState<string | null>(null);
  const [keypadRect, setKeypadRect] = useState<Rect | null>(null);
  const amountRef = useRef<View>(null);

  // Pencere her açılışta (ve ödeme değişince) taslak ödemeden doldurulur.
  useEffect(() => {
    setAmount(payment?.amount ?? null);
    setPaidOn(payment?.paidOn ?? null);
    setKeypadRect(null);
  }, [payment?.id]);

  function openKeypad() {
    amountRef.current?.measureInWindow((x, y, width, height) => setKeypadRect({ x, y, width, height }));
  }

  function handleSave() {
    if (payment === null || amount === null || amount <= 0 || paidOn === null) return;
    updateOrderPayment(orderId, payment.id, { amount, paidOn });
    onClose();
  }

  function confirmRemove() {
    if (payment === null) return;
    Alert.alert('Ödeme silinsin mi?', 'Ödeme satırı kalkar, Kalan buna göre artar.', [
      { text: 'Vazgeç', style: 'cancel' },
      {
        text: 'Sil',
        style: 'destructive',
        onPress: () => {
          removeOrderPayment(orderId, payment.id);
          onClose();
        },
      },
    ]);
  }

  return (
    <>
      <FormModal
        visible={payment !== null}
        title="Ödeme"
        onClose={onClose}
        onSave={handleSave}
        canSave={amount !== null && amount > 0 && paidOn !== null}
      >
        <View className="gap-1.5">
          <AppText variant="label">Tutar (TL)</AppText>
          <Pressable
            ref={amountRef}
            onPress={openKeypad}
            accessibilityLabel="Ödeme tutarı"
            className="justify-center rounded-xl border-[1.5px] border-line-strong bg-white px-4"
            style={{ height: TOUCH.fieldHeight }}
          >
            <AppText variant="measurement" className="font-num-bold text-[20px]" numberOfLines={1}>
              {amount === null ? '—' : formatMoney(amount)}
            </AppText>
          </Pressable>
        </View>

        <DeliveryDateBox
          label="Tarih"
          value={paidOn}
          onChange={(stored) => {
            if (stored !== null) setPaidOn(stored);
          }}
          clearable={false}
          accessibilityLabel="Ödeme tarihi"
        />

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
      </FormModal>

      {payment !== null && keypadRect !== null && (
        <NumericKeypad
          fieldLabel="Ödeme (TL)"
          currentValue={amount}
          fieldRect={keypadRect}
          unitSuffix="TL"
          min={0}
          minMessage="0'dan büyük olmalı"
          // "Sil" boşaltır (null): ödeme tutarsız olamaz, taslak değişmez.
          onSubmit={(value) => {
            if (value !== null && value > 0) setAmount(value);
          }}
          onClose={() => setKeypadRect(null)}
        />
      )}
    </>
  );
}
