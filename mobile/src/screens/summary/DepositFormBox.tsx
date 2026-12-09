import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { FormModal } from '../../components/shared/FormModal';
import type { Rect } from '../../components/shared/keypadPosition';
import { NumericKeypad } from '../../components/shared/NumericKeypad';
import { AppText } from '../../components/ui/AppText';
import type { Order, PaymentMethod } from '@shared/domain/order';
import { formatMoney } from '@shared/domain/pricing';
import { useMeasurementStore } from '../../store/measurementStore';
import { TOUCH } from '../../theme/layout';
import { PaymentMethodPicker } from './PaymentMethodPicker';

interface DepositFormBoxProps {
  order: Order;
  visible: boolean;
  onClose: () => void;
}

/**
 * Kapora penceresi (Teslim Revize AU): Tutar (birimsiz tuş takımı, `Alınan Kapora (TL)`) + Ödeme Türü, tarih yok.
 * Tuş takımında "Sil" tutarı boşaltır (`null`), Kaydet ile kapora ve tür birlikte silinir (`setOrderDeposit`:
 * tutar `null` -> tür `null`). Kilitli siparişte de açık (kapora gibi).
 */
export function DepositFormBox({ order, visible, onClose }: DepositFormBoxProps) {
  const setOrderDeposit = useMeasurementStore((state) => state.setOrderDeposit);
  const [amount, setAmount] = useState<number | null>(null);
  const [method, setMethod] = useState<PaymentMethod | null>(null);
  const [keypadRect, setKeypadRect] = useState<Rect | null>(null);
  const amountRef = useRef<View>(null);

  // Her açılışta mevcut kapora ve türünden doldurulur.
  useEffect(() => {
    if (!visible) return;
    setAmount(order.deposit);
    setMethod(order.depositMethod);
    setKeypadRect(null);
  }, [visible]);

  function openKeypad() {
    amountRef.current?.measureInWindow((x, y, width, height) => setKeypadRect({ x, y, width, height }));
  }

  function handleSave() {
    setOrderDeposit(order.id, amount, method);
    onClose();
  }

  return (
    <>
      <FormModal visible={visible} title="Alınan Kapora" onClose={onClose} onSave={handleSave} canSave>
        <View className="gap-1.5">
          <AppText variant="label">Tutar (TL)</AppText>
          <Pressable
            ref={amountRef}
            onPress={openKeypad}
            accessibilityLabel="Kapora tutarı"
            className="justify-center rounded-xl border-[1.5px] border-line-strong bg-white px-4"
            style={{ height: TOUCH.fieldHeight }}
          >
            <AppText variant="measurement" className="font-num-bold text-[20px]" numberOfLines={1}>
              {amount === null ? '—' : formatMoney(amount)}
            </AppText>
          </Pressable>
        </View>

        <PaymentMethodPicker value={method} onChange={setMethod} />
      </FormModal>

      {visible && keypadRect !== null && (
        <NumericKeypad
          fieldLabel="Alınan Kapora (TL)"
          currentValue={amount}
          fieldRect={keypadRect}
          unitSuffix="TL"
          // "Sil" alanı boşaltır (`null`, `0` değil): kapora ve türü Kaydet'te silinir.
          onSubmit={(value) => setAmount(value)}
          onClose={() => setKeypadRect(null)}
        />
      )}
    </>
  );
}
