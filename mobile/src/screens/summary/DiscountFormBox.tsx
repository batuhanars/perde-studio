import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { FormModal } from '../../components/shared/FormModal';
import type { Rect } from '../../components/shared/keypadPosition';
import { NumericKeypad } from '../../components/shared/NumericKeypad';
import { AppText } from '../../components/ui/AppText';
import { MESSAGES } from '../../lib/messages';
import { withOrderMessage } from '../../store/actionMessages';
import { useMeasurementStore } from '../../store/measurementStore';
import { TOUCH } from '../../theme/layout';
import type { Order } from '@shared/domain/order';
import { DISCOUNT_CLEAR_HINT, discountKindInfo, discountPreview, initialDiscountKind, storedDiscount, type DiscountKind } from '@shared/domain/orderDiscount';
import { formatMoney } from '@shared/domain/pricing';
import { DiscountKindPicker } from './DiscountKindPicker';

interface DiscountFormBoxProps {
  order: Order;
  visible: boolean;
  onClose: () => void;
}

function valueText(kind: DiscountKind, value: number | null): string {
  if (value === null) return '—';
  if (kind === 'amount') return formatMoney(value);
  const text = String(value).replace('.', ',');
  return kind === 'percent' ? `%${text}` : text;
}

/**
 * İskonto penceresi: tür (tutar, yüzde, bölen) + değer (tuş takımı) + canlı karşılığı. Tür değişince yazılan sayı
 * taşınmaz (10 TL ile %10 karışmasın). Tuş takımında "Sil" boşaltır, Kaydet iskontoyu kaldırır.
 */
export function DiscountFormBox({ order, visible, onClose }: DiscountFormBoxProps) {
  const setOrderDiscount = useMeasurementStore((state) => state.setOrderDiscount);
  const [kind, setKind] = useState<DiscountKind>('amount');
  const [value, setValue] = useState<number | null>(null);
  const [keypadRect, setKeypadRect] = useState<Rect | null>(null);
  const fieldRef = useRef<View>(null);
  const info = discountKindInfo(kind);

  function selectKind(next: DiscountKind) {
    const stored = storedDiscount(order);
    setKind(next);
    setValue(stored?.kind === next ? stored.value : null);
  }

  // Her açılışta siparişteki iskontodan doldurulur.
  useEffect(() => {
    if (!visible) return;
    selectKind(initialDiscountKind(order, useMeasurementStore.getState().orders));
    setKeypadRect(null);
  }, [visible]);

  function openKeypad() {
    fieldRef.current?.measureInWindow((x, y, width, height) => setKeypadRect({ x, y, width, height }));
  }

  function handleSave() {
    withOrderMessage(order.id, MESSAGES.discountSaved, () => setOrderDiscount(order.id, kind, value));
    onClose();
  }

  return (
    <>
      <FormModal visible={visible} title="İskonto" onClose={onClose} onSave={handleSave} canSave>
        <DiscountKindPicker value={kind} onChange={selectKind} />
        <View className="gap-1.5">
          <AppText variant="label">{info.fieldLabel}</AppText>
          <Pressable
            ref={fieldRef}
            onPress={openKeypad}
            accessibilityLabel={info.fieldLabel}
            className="justify-center rounded-xl border-[1.5px] border-line-strong bg-white px-4"
            style={{ height: TOUCH.fieldHeight }}
          >
            <AppText variant="measurement" className="font-num-bold text-[20px]" numberOfLines={1}>
              {valueText(kind, value)}
            </AppText>
          </Pressable>
          <AppText variant="subtitle">{discountPreview(order, kind, value) ?? `${info.hint} ${DISCOUNT_CLEAR_HINT}`}</AppText>
        </View>
      </FormModal>

      {visible && keypadRect !== null && (
        <NumericKeypad
          fieldLabel={info.fieldLabel}
          currentValue={value}
          fieldRect={keypadRect}
          unitSuffix={info.suffix}
          min={kind === 'divisor' ? 1 : undefined}
          max={kind === 'percent' ? 100 : undefined}
          minMessage={info.errorText}
          maxMessage={info.errorText}
          hint={(typed) => discountPreview(order, kind, typed)}
          onSubmit={setValue}
          onClose={() => setKeypadRect(null)}
        />
      )}
    </>
  );
}
