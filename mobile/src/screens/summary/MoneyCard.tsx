import { Fragment, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import type { Rect } from '../../components/shared/keypadPosition';
import { confirmCancelOrder, confirmLockOrder, confirmUncancelOrder, confirmUnlockOrder } from '../../components/shared/confirmOrderLock';
import { HoldPanel } from '../../components/shared/HoldPanel';
import { NumericKeypad } from '../../components/shared/NumericKeypad';
import { ActionIcon } from '../../components/ui/actionIcons';
import { AppText } from '../../components/ui/AppText';
import { canCompleteJob, documentsAvailable } from '@shared/domain/jobPage';
import { isOrderCancelled, isOrderLocked, type Order, type OrderPayment } from '@shared/domain/order';
import { formatDiscount, orderMoney, orderMoneyRows, type MoneySign } from '@shared/domain/orderSummary';
import { formatMoney } from '@shared/domain/pricing';
import { useAccountReadOnly } from '../../store/authStore';
import { useCustomerStore } from '../../store/customerStore';
import { useEditHolder } from '../../store/editHoldStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { TOUCH } from '../../theme/layout';
import { DepositFormBox } from './DepositFormBox';
import { DocumentButtons } from './DocumentButtons';
import { PaymentFormBox } from './PaymentFormBox';

type KeypadField = { field: 'discount'; rect: Rect };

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
function AddPaymentButton({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityLabel="Ödeme Ekle"
      className="flex-row items-center justify-center gap-2 rounded-xl border-[1.5px] border-dashed border-add-border bg-add-bg"
      style={{ height: TOUCH.buttonMin }}
    >
      <ActionIcon action="addPayment" className="text-primary" />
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
 * `PaymentFormBox` (tutar, tarih, tür, sil). Altında kesikli "+ Ödeme Ekle": aynı pencere yeni kipte (Teslim Revize AU).
 * Alınan Kapora dokununca `DepositFormBox` (tutar + tür). İkisi de
 * kilitliyken açık (kapora gibi).
 *
 * **Kilit (Sipariş Kilit L-c/L-d/L-e):** Kalan'ın altında "İşi Kilitle"
 * (birincil; eksik varsa onaylı) ya da kilitliyken "İşi Düzenlemeye Aç"
 * (ikincil; onaylı). Kilitliyken İskonto düzenlenemez (değer görünür), Alınan
 * Kapora açık kalır (sahibi kararı).
 */
export function MoneyCard({ order }: { order: Order }) {
  // Salt okunur hesap ya da başka istemcide düzenlenen sipariş (Web D1): ödeme, iskonto ve kilit düğmeleri kapalı.
  const accountOnlyReadOnly = useAccountReadOnly();
  const editBlocked = useEditHolder(order.id) !== null;
  const cancelled = isOrderCancelled(order);
  // İptal sipariş tamamen salt okunur (Teslim Revize BE): kapora/ödeme/iskonto, belge ve kilit düğmeleri kapalı; yalnız İptali Geri Al.
  const accountReadOnly = accountOnlyReadOnly || editBlocked || cancelled;
  const locked = isOrderLocked(order);
  const customerArchived = useCustomerStore((state) =>
    state.customers.some((customer) => customer.id === order.customerId && customer.archivedAt !== null)
  );
  const setOrderDiscountDivisor = useMeasurementStore((state) => state.setOrderDiscountDivisor);
  const money = orderMoney(order);

  const [keypad, setKeypad] = useState<KeypadField | null>(null);
  const discountRef = useRef<View>(null);
  const [editingPayment, setEditingPayment] = useState<OrderPayment | null>(null);
  const [addingPayment, setAddingPayment] = useState(false);
  const [editingDeposit, setEditingDeposit] = useState(false);

  function openDiscountKeypad() {
    discountRef.current?.measureInWindow((x, y, width, height) => setKeypad({ field: 'discount', rect: { x, y, width, height } }));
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
      <View className="gap-2.5 rounded-[14px] border border-line-softer bg-white p-3">
        <AppText variant="label" className="px-1 font-sans-bold text-[12px] tracking-[0.1em] text-text-label">
          Tutar Özeti
        </AppText>

        {orderMoneyRows(order, money).map((row) => {
          if (row.key === 'discount') {
            return (
              <SignedRow key={row.key} sign={row.sign}>
                {locked || accountReadOnly ? (
                  <ReadRow label={row.label} value={row.value} tone="plain" />
                ) : (
                  <EditRow label={row.label} value={row.value} onPress={openDiscountKeypad} rowRef={discountRef} />
                )}
              </SignedRow>
            );
          }
          if (row.key === 'deposit') {
            return (
              <SignedRow key={row.key} sign={row.sign}>
                {accountReadOnly ? (
                  <ReadRow label={row.label} value={row.value} tone="plain" />
                ) : (
                  <EditRow label={row.label} value={row.value} onPress={() => setEditingDeposit(true)} />
                )}
              </SignedRow>
            );
          }
          if (row.key === 'payment') {
            const payment = order.payments.find((candidate) => candidate.id === row.paymentId);
            return (
              <SignedRow key={row.paymentId} sign={row.sign}>
                {accountReadOnly ? (
                  <ReadRow label={row.label} value={row.value} tone="plain" />
                ) : (
                  <EditRow
                    label={row.label}
                    value={row.value}
                    onPress={() => {
                      if (payment !== undefined) setEditingPayment(payment);
                    }}
                  />
                )}
              </SignedRow>
            );
          }
          if (row.key === 'remaining') {
            return (
              <Fragment key={row.key}>
                {!accountReadOnly && (
                  <View className="flex-row gap-1.5">
                    <View className="w-5" />
                    <View className="min-w-0 flex-1">
                      <AddPaymentButton onPress={() => setAddingPayment(true)} />
                    </View>
                  </View>
                )}
                <SignedRow sign={row.sign}>
                  <View className="rounded-xl bg-primary px-4 py-3.5" accessibilityLabel={row.label || row.value}>
                    <View className="flex-row items-center justify-between gap-2">
                      {row.label !== '' && (
                        <AppText variant="label" className="font-sans-bold text-[13px] tracking-[0.1em] text-white">
                          {row.label}
                        </AppText>
                      )}
                      <AppText variant="measurement" className="ml-auto shrink font-num-bold text-[30px] text-white" numberOfLines={1} adjustsFontSizeToFit>
                        {row.value}
                      </AppText>
                    </View>
                    {row.note !== undefined && row.note !== null && (
                      <AppText variant="body" className="text-right text-[14px] text-white">
                        {row.note}
                      </AppText>
                    )}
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
      </View>

      {documentsAvailable(order) && (
        <View className="mt-3">
          <DocumentButtons order={order} />
        </View>
      )}

      {accountReadOnly ? null : locked ? (
        <Pressable
          onPress={() => confirmUnlockOrder(order.id)}
          accessibilityLabel="İşi Düzenlemeye Aç"
          className="items-center justify-center rounded-xl border border-line-strong bg-white"
          style={{ minHeight: TOUCH.buttonMin }}
        >
          <AppText variant="body" className="font-sans-bold text-base text-text-secondary">
            İşi Düzenlemeye Aç
          </AppText>
        </Pressable>
      ) : !canCompleteJob(order, customerArchived) ? null : (
        <Pressable
          onPress={() => confirmLockOrder(order)}
          accessibilityLabel="Siparişi Onayla"
          className="mt-3 items-center justify-center rounded-xl bg-primary"
          style={{ minHeight: TOUCH.buttonMin }}
        >
          <AppText variant="body" className="font-sans-bold text-base text-white">
            Siparişi Onayla
          </AppText>
        </Pressable>
      )}
      <HoldPanel order={order} part="button" />
      {!accountOnlyReadOnly && !editBlocked && (
        <Pressable
          onPress={() => (cancelled ? confirmUncancelOrder(order) : confirmCancelOrder(order))}
          accessibilityLabel={cancelled ? 'İptali Geri Al' : 'İşi İptal Et'}
          className="mt-3 items-center justify-center rounded-xl border border-line-strong bg-white"
          style={{ minHeight: TOUCH.buttonMin }}
        >
          <AppText variant="body" className={cancelled ? 'font-sans-bold text-base text-text-secondary' : 'font-sans-bold text-base text-danger-fg'}>
            {cancelled ? 'İptali Geri Al' : 'İşi İptal Et'}
          </AppText>
        </Pressable>
      )}

      {keypad !== null && (
        <NumericKeypad
          key={keypad.field}
          fieldLabel="İskonto (bölen)"
          // Eski yüzdeli ya da tutarlı siparişte boş açılır (A-d): `discountDivisor` null.
          currentValue={order.discountDivisor}
          fieldRect={keypad.rect}
          // Bölende birim eki yok ('' birimsiz kipi açar: ondalık girilir, değer olduğu gibi döner).
          unitSuffix=""
          min={1}
          minMessage="1'den büyük olmalı"
          hint={discountHint}
          onSubmit={(value) => setOrderDiscountDivisor(order.id, value)}
          onClose={() => setKeypad(null)}
        />
      )}

      <PaymentFormBox
        orderId={order.id}
        payment={editingPayment}
        creating={addingPayment}
        onClose={() => {
          setEditingPayment(null);
          setAddingPayment(false);
        }}
      />
      <DepositFormBox order={order} visible={editingDeposit} onClose={() => setEditingDeposit(false)} />
    </View>
  );
}
