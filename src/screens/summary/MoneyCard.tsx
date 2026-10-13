import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import type { Rect } from '../../components/shared/keypadPosition';
import { confirmLockOrder, confirmUnlockOrder } from '../../components/shared/confirmOrderLock';
import { NumericKeypad } from '../../components/shared/NumericKeypad';
import { AppText } from '../../components/ui/AppText';
import { isOrderLocked, type Order } from '../../domain/order';
import { formatDiscount, MONEY_LABELS, orderMoney } from '../../domain/orderSummary';
import { formatMoney } from '../../domain/pricing';
import { useMeasurementStore } from '../../store/measurementStore';
import { TOUCH } from '../../theme/layout';
import { DocumentButtons } from './DocumentButtons';

type KeypadField = { field: 'discount' | 'deposit'; rect: Rect };

const ROW_CLASS = 'flex-row items-center justify-between gap-2 rounded-[10px] border px-3.5';

/** Düzenlenemeyen satır; `tone` tasarımın üç zemini: nötr, vurgulu (anlaşılan / genel). */
function ReadRow({ label, value, tone }: { label: string; value: string; tone: 'plain' | 'accent' }) {
  return (
    <View
      className={`${ROW_CLASS} ${tone === 'accent' ? 'border-primary-border bg-primary-light' : 'border-line-softer bg-surface-alt'}`}
      style={{ minHeight: TOUCH.rowMax }}
    >
      <AppText
        variant="body"
        className={tone === 'accent' ? 'shrink font-sans-bold text-[14px] text-primary-dark' : 'shrink font-sans-semibold text-[14px] text-text-muted'}
        numberOfLines={2}
      >
        {label}
      </AppText>
      <AppText
        variant="measurement"
        className={tone === 'accent' ? 'font-num-bold text-[22px] text-primary-dark' : 'font-num-bold text-[20px]'}
        numberOfLines={1}
      >
        {value}
      </AppText>
    </View>
  );
}

/** Dokununca tuş takımı açan satır (İskonto, Alınan Kapora): beyaz zemin, altı çizili değer. */
function EditRow({
  label,
  value,
  onPress,
  rowRef,
}: {
  label: string;
  value: string;
  onPress: () => void;
  rowRef: React.RefObject<View | null>;
}) {
  return (
    <Pressable
      ref={rowRef}
      onPress={onPress}
      accessibilityLabel={label}
      className={`${ROW_CLASS} border-line-strong bg-white`}
      style={{ minHeight: TOUCH.rowMax }}
    >
      <AppText variant="body" className="shrink font-sans-semibold text-[14px] text-text-muted" numberOfLines={2}>
        {label}
      </AppText>
      <AppText
        variant="measurement"
        className="border-b-[1.5px] border-text font-num-bold text-[20px]"
        numberOfLines={1}
      >
        {value}
      </AppText>
    </Pressable>
  );
}

/**
 * "TUTAR ÖZETİ" kartı (Ö1, Ö7). Her satır `orderMoney`den türer (saklanan
 * toplam yok). İskonto ve Alınan Kapora dokununca birimsiz tuş takımı
 * (`unitSuffix="TL"`) açar; "Sil" alanı boşaltır (`null`, `0` değil).
 * `null` iskonto/kapora `—` gösterilir, hesapta 0 sayılır. Negatif sonuçlar
 * olduğu gibi gösterilir.
 *
 * **Kilit (Sipariş Kilit L-c/L-d/L-e):** Kalan'ın altında "Siparişi Kilitle"
 * (birincil; eksik varsa onaylı) ya da kilitliyken "Siparişi Düzenlemeye Aç"
 * (ikincil; onaylı). Kilitliyken İskonto düzenlenemez (değer görünür), Alınan
 * Kapora açık kalır (sahibi kararı).
 */
export function MoneyCard({ order }: { order: Order }) {
  const locked = isOrderLocked(order);
  const setOrderDiscount = useMeasurementStore((state) => state.setOrderDiscount);
  const setOrderDeposit = useMeasurementStore((state) => state.setOrderDeposit);
  const money = orderMoney(order);

  const [keypad, setKeypad] = useState<KeypadField | null>(null);
  const discountRef = useRef<View>(null);
  const depositRef = useRef<View>(null);

  function openKeypad(field: 'discount' | 'deposit') {
    const node = field === 'discount' ? discountRef.current : depositRef.current;
    node?.measureInWindow((x, y, width, height) => setKeypad({ field, rect: { x, y, width, height } }));
  }

  const discountText = formatDiscount(order.discount);

  return (
    <View className="gap-2.5">
      <AppText variant="label" className="font-sans-bold text-[12px] tracking-[0.1em] text-text-label">
        Tutar Özeti
      </AppText>

      <ReadRow label={MONEY_LABELS.listTotal} value={formatMoney(money.listTotal)} tone="plain" />
      {locked ? (
        <ReadRow label={MONEY_LABELS.discount} value={discountText} tone="plain" />
      ) : (
        <EditRow label={MONEY_LABELS.discount} value={discountText} onPress={() => openKeypad('discount')} rowRef={discountRef} />
      )}
      <ReadRow label={MONEY_LABELS.agreed} value={formatMoney(money.agreed)} tone="accent" />
      <ReadRow label={MONEY_LABELS.accessories} value={formatMoney(money.accessories)} tone="plain" />
      <ReadRow label={MONEY_LABELS.grandTotal} value={formatMoney(money.grandTotal)} tone="accent" />
      <EditRow
        label={MONEY_LABELS.deposit}
        value={order.deposit === null ? '—' : formatMoney(order.deposit)}
        onPress={() => openKeypad('deposit')}
        rowRef={depositRef}
      />

      <View className="flex-row items-center justify-between gap-2 rounded-xl bg-primary px-4 py-3.5" accessibilityLabel="Kalan">
        <AppText variant="label" className="font-sans-bold text-[13px] tracking-[0.1em] text-white">
          Kalan
        </AppText>
        <AppText variant="measurement" className="shrink font-num-bold text-[30px] text-white" numberOfLines={1}>
          {formatMoney(money.remaining)}
        </AppText>
      </View>

      {locked && (
        <View className="mt-3">
          <DocumentButtons order={order} />
        </View>
      )}

      {locked ? (
        <Pressable
          onPress={() => confirmUnlockOrder(order.id)}
          accessibilityLabel="Siparişi Düzenlemeye Aç"
          className="items-center justify-center rounded-xl border border-line-strong bg-white"
          style={{ minHeight: TOUCH.buttonMin }}
        >
          <AppText variant="body" className="font-sans-bold text-base text-text-secondary">
            Siparişi Düzenlemeye Aç
          </AppText>
        </Pressable>
      ) : (
        <Pressable
          onPress={() => confirmLockOrder(order)}
          accessibilityLabel="Siparişi Kilitle"
          className="mt-3 items-center justify-center rounded-xl bg-primary"
          style={{ minHeight: TOUCH.buttonMin }}
        >
          <AppText variant="body" className="font-sans-bold text-base text-white">
            Siparişi Kilitle
          </AppText>
        </Pressable>
      )}
      {!locked && (
        <AppText variant="subtitle" className="text-center text-[13px] text-text-label">
          Belge için siparişi kilitleyin.
        </AppText>
      )}

      {keypad !== null && (
        <NumericKeypad
          key={keypad.field}
          fieldLabel={keypad.field === 'discount' ? 'İskonto (TL)' : 'Alınan Kapora (TL)'}
          currentValue={keypad.field === 'discount' ? order.discount : order.deposit}
          fieldRect={keypad.rect}
          unitSuffix="TL"
          onSubmit={(value) =>
            keypad.field === 'discount' ? setOrderDiscount(order.id, value) : setOrderDeposit(order.id, value)
          }
          onClose={() => setKeypad(null)}
        />
      )}
    </View>
  );
}
