import { Fragment, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import type { Rect } from '../../components/shared/keypadPosition';
import { confirmLockOrder, confirmUnlockOrder } from '../../components/shared/confirmOrderLock';
import { NumericKeypad } from '../../components/shared/NumericKeypad';
import { AppText } from '../../components/ui/AppText';
import { isOrderLocked, type Order, type OrderPayment } from '../../domain/order';
import { deliveryDateFromPicker, formatDiscount, orderMoney, orderMoneyRows, type MoneySign } from '../../domain/orderSummary';
import { formatMoney } from '../../domain/pricing';
import { useMeasurementStore } from '../../store/measurementStore';
import { TOUCH } from '../../theme/layout';
import { DocumentButtons } from './DocumentButtons';
import { PaymentFormBox } from './PaymentFormBox';

type KeypadField = { field: 'discount' | 'deposit' | 'payment'; rect: Rect };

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

/**
 * Satırın solunda matematik işareti sütunu (`MoneyRow.sign`, AO3/19): satırın kendisi `flex-1`, işaret ayrı dar sütunda.
 * `'='` satırının üstünde ince çizgi (toplam çizgisi).
 */
function SignedRow({ sign, children }: { sign: MoneySign; children: React.ReactNode }) {
  return (
    <View>
      {sign === '=' && <View className="mb-2 ml-7 h-px bg-line-strong" />}
      <View className="flex-row items-center gap-1.5">
        <AppText variant="measurement" className="w-5 text-center font-num-bold text-[20px] text-text-label" accessibilityElementsHidden>
          {sign}
        </AppText>
        <View className="min-w-0 flex-1">{children}</View>
      </View>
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
  rowRef?: React.RefObject<View | null>;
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

/** Kesikli "+ Ödeme Ekle" düğmesi: mevcut "Ekle" görsel dili (`add` token'ları), kaporadan sonra yeni ödeme. */
function AddPaymentButton({ onPress, buttonRef }: { onPress: () => void; buttonRef: React.RefObject<View | null> }) {
  return (
    <Pressable
      ref={buttonRef}
      onPress={onPress}
      accessibilityLabel="Ödeme Ekle"
      className="items-center justify-center rounded-xl border-[1.5px] border-dashed border-add-border bg-add-bg"
      style={{ height: TOUCH.buttonMin }}
    >
      <AppText variant="body" className="font-sans-bold text-base text-primary">
        + Ödeme Ekle
      </AppText>
    </Pressable>
  );
}

/**
 * "TUTAR ÖZETİ" kartı (Ö1, Ö7). Her satır `orderMoney`den türer (saklanan
 * toplam yok); sıra ve etiketler `orderMoneyRows`tan (Teslim J5). İskonto ve Alınan Kapora dokununca birimsiz tuş takımı
 * (`unitSuffix="TL"`) açar; "Sil" alanı boşaltır (`null`, `0` değil).
 * `null` iskonto/kapora `—` gösterilir, hesapta 0 sayılır. Negatif sonuçlar
 * olduğu gibi gösterilir.
 *
 * **Ödemeler (Teslim Revize AR):** Alınan Kapora'nın altında her ödeme bir satır (`Ödeme · GG.AA.YYYY`); dokununca
 * `PaymentFormBox` (tutar, tarih, sil). Altında kesikli "+ Ödeme Ekle": birimsiz tuş takımı, tarih bugün. İkisi de
 * kilitliyken açık (kapora gibi).
 *
 * **Kilit (Sipariş Kilit L-c/L-d/L-e):** Kalan'ın altında "Siparişi Kilitle"
 * (birincil; eksik varsa onaylı) ya da kilitliyken "Siparişi Düzenlemeye Aç"
 * (ikincil; onaylı). Kilitliyken İskonto düzenlenemez (değer görünür), Alınan
 * Kapora açık kalır (sahibi kararı).
 */
export function MoneyCard({ order }: { order: Order }) {
  const locked = isOrderLocked(order);
  const setOrderDiscountDivisor = useMeasurementStore((state) => state.setOrderDiscountDivisor);
  const setOrderDeposit = useMeasurementStore((state) => state.setOrderDeposit);
  const addOrderPayment = useMeasurementStore((state) => state.addOrderPayment);
  const money = orderMoney(order);

  const [keypad, setKeypad] = useState<KeypadField | null>(null);
  const discountRef = useRef<View>(null);
  const depositRef = useRef<View>(null);
  const addPaymentRef = useRef<View>(null);
  const [editingPayment, setEditingPayment] = useState<OrderPayment | null>(null);

  function openKeypad(field: 'discount' | 'deposit' | 'payment') {
    const node = field === 'discount' ? discountRef.current : field === 'deposit' ? depositRef.current : addPaymentRef.current;
    node?.measureInWindow((x, y, width, height) => setKeypad({ field, rect: { x, y, width, height } }));
  }

  // Yazılan bölenin canlı TL karşılığı (A-d, AG): hesap `orderMoney` ile aynı fonksiyondan.
  // J5: iskonto aksesuarı kapsıyorsa taban liste + aksesuar, sonuç satırı "Genel Toplam".
  function discountHint(value: number | null): string | null {
    const base = order.discountIncludesItems ? money.listTotal + money.accessories : money.listTotal;
    if (value === null || value <= 1 || base <= 0) return null;
    const preview = orderMoney({ ...order, discount: null, discountPercent: null, discountDivisor: value });
    const label = order.discountIncludesItems ? 'Genel Toplam' : 'Anlaşılan';
    return `= ${formatDiscount(preview.discount)} · ${label} ${formatMoney(preview.agreed)}`;
  }

  return (
    <View className="gap-2.5">
      <AppText variant="label" className="font-sans-bold text-[12px] tracking-[0.1em] text-text-label">
        Tutar Özeti
      </AppText>

      {orderMoneyRows(order, money).map((row) => {
        if (row.key === 'discount') {
          return (
            <SignedRow key={row.key} sign={row.sign}>
              {locked ? (
                <ReadRow label={row.label} value={row.value} tone="plain" />
              ) : (
                <EditRow label={row.label} value={row.value} onPress={() => openKeypad('discount')} rowRef={discountRef} />
              )}
            </SignedRow>
          );
        }
        if (row.key === 'deposit') {
          return (
            <SignedRow key={row.key} sign={row.sign}>
              <EditRow label={row.label} value={row.value} onPress={() => openKeypad('deposit')} rowRef={depositRef} />
            </SignedRow>
          );
        }
        if (row.key === 'payment') {
          const payment = order.payments.find((candidate) => candidate.id === row.paymentId);
          return (
            <SignedRow key={row.paymentId} sign={row.sign}>
              <EditRow
                label={row.label}
                value={row.value}
                onPress={() => {
                  if (payment !== undefined) setEditingPayment(payment);
                }}
              />
            </SignedRow>
          );
        }
        if (row.key === 'remaining') {
          return (
            <Fragment key={row.key}>
              <View className="flex-row gap-1.5">
                <View className="w-5" />
                <View className="min-w-0 flex-1">
                  <AddPaymentButton onPress={() => openKeypad('payment')} buttonRef={addPaymentRef} />
                </View>
              </View>
              <SignedRow sign={row.sign}>
                <View className="flex-row items-center justify-between gap-2 rounded-xl bg-primary px-4 py-3.5" accessibilityLabel="Kalan">
                  <AppText variant="label" className="font-sans-bold text-[13px] tracking-[0.1em] text-white">
                    Kalan
                  </AppText>
                  <AppText variant="measurement" className="shrink font-num-bold text-[30px] text-white" numberOfLines={1}>
                    {row.value}
                  </AppText>
                </View>
              </SignedRow>
            </Fragment>
          );
        }
        const accent = row.key === 'agreed' || row.key === 'grandTotal';
        return (
          <SignedRow key={row.key} sign={row.sign}>
            <ReadRow label={row.label} value={row.value} tone={accent ? 'accent' : 'plain'} />
          </SignedRow>
        );
      })}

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
          fieldLabel={keypad.field === 'discount' ? 'İskonto (bölen)' : keypad.field === 'payment' ? 'Ödeme (TL)' : 'Alınan Kapora (TL)'}
          // Eski yüzdeli ya da tutarlı siparişte boş açılır (A-d): `discountDivisor` null.
          currentValue={keypad.field === 'discount' ? order.discountDivisor : keypad.field === 'payment' ? null : order.deposit}
          fieldRect={keypad.rect}
          // Bölende birim eki yok ('' birimsiz kipi açar: ondalık girilir, değer olduğu gibi döner).
          unitSuffix={keypad.field === 'discount' ? '' : 'TL'}
          min={keypad.field === 'discount' ? 1 : keypad.field === 'payment' ? 0 : undefined}
          minMessage={keypad.field === 'discount' ? "1'den büyük olmalı" : keypad.field === 'payment' ? "0'dan büyük olmalı" : undefined}
          hint={keypad.field === 'discount' ? discountHint : undefined}
          onSubmit={(value) => {
            if (keypad.field === 'discount') setOrderDiscountDivisor(order.id, value);
            else if (keypad.field === 'deposit') setOrderDeposit(order.id, value);
            // Boş / 0 tutar kayıt açmaz; tarih bugün (yerel gün).
            else if (value !== null && value > 0) addOrderPayment(order.id, value, deliveryDateFromPicker(new Date()));
          }}
          onClose={() => setKeypad(null)}
        />
      )}

      <PaymentFormBox orderId={order.id} payment={editingPayment} onClose={() => setEditingPayment(null)} />
    </View>
  );
}
