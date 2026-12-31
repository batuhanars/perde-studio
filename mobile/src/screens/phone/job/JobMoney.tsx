import { useState } from 'react';
import { Pressable, View } from 'react-native';

import { paidPercent } from '@shared/domain/jobPage';
import type { Order, OrderPayment } from '@shared/domain/order';
import { orderMoney, orderMoneyRows, orderWarningText, type MoneyRow } from '@shared/domain/orderSummary';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { TOUCH } from '../../../theme/layout';
import { PhoneButton } from '../PhoneButton';
import { DepositSheet } from './DepositSheet';
import { DiscountSheet } from './DiscountSheet';
import { JobSection } from './JobSection';
import { PaymentSheet } from './PaymentSheet';

function DetailRow({ row, hint, onPress }: { row: MoneyRow; hint?: string; onPress?: () => void }) {
  const value = `${row.sign === '−' && row.value !== '—' ? '−' : ''}${row.value}`;
  return (
    <Pressable
      onPress={onPress}
      disabled={onPress === undefined}
      accessibilityRole={onPress === undefined ? 'text' : 'button'}
      accessibilityHint={onPress === undefined ? undefined : hint}
      className="flex-row items-center justify-between gap-3 py-1"
      style={onPress === undefined ? undefined : { minHeight: TOUCH.rowMin }}
    >
      <AppText className="shrink font-sans-medium text-[15px] text-text-muted">{row.label}</AppText>
      <View className="flex-row items-center gap-2">
        <AppText className="font-num-bold text-[18px]">{value}</AppText>
        {onPress !== undefined && <MaterialIcons name="edit" size={16} className="text-text-muted" />}
      </View>
    </Pressable>
  );
}

/** Para: satırlar tabletle aynı (`orderMoneyRows`), Kalan büyük. İskonto onaylı işte kapalıdır, kapora ve ödeme açık kalır. */
export function JobMoney({ order, writable }: { order: Order; writable: boolean }) {
  const [sheet, setSheet] = useState<{ payment: OrderPayment | null } | null>(null);
  const [amountSheet, setAmountSheet] = useState<'discount' | 'deposit' | null>(null);
  const canDiscount = writable && order.lockedAt === null;
  const money = orderMoney(order);
  const rows = orderMoneyRows(order, money);
  const percent = paidPercent(money);
  const remaining = rows.find((row) => row.key === 'remaining');
  const warning = order.lockedAt === null ? orderWarningText(order) : null;

  return (
    <JobSection title="Ödeme">
      {warning !== null && (
        <View className="rounded-[10px] border border-eksik-border bg-eksik-bg px-3 py-2">
          <AppText className="font-sans-bold text-[14px] text-eksik-dark">{warning}</AppText>
        </View>
      )}
      <View className="gap-3 rounded-xl border border-line bg-white p-3.5">
        <View className="flex-row flex-wrap items-center justify-between gap-3">
          <View className="shrink">
            {remaining !== undefined && remaining.label !== '' && <AppText variant="subtitle">{remaining.label}</AppText>}
            <AppText className="font-num-bold text-[32px]">{remaining?.value}</AppText>
            {remaining?.note ? <AppText variant="subtitle">{remaining.note}</AppText> : null}
          </View>
          {writable && <PhoneButton icon="addPayment" label="+ Ödeme Ekle" onPress={() => setSheet({ payment: null })} />}
        </View>
        {percent !== null && (
          <View className="h-2 overflow-hidden rounded-full bg-surface-alt">
            <View className="h-full bg-primary" style={{ width: `${percent}%` }} />
          </View>
        )}
        <View>
          {rows
            .filter((row) => row.key !== 'remaining')
            .map((row) => {
              const payment = order.payments.find((candidate) => candidate.id === row.paymentId);
              if (row.key === 'discount') {
                return <DetailRow key={row.key} row={row} hint="İskontoyu düzenle" onPress={canDiscount ? () => setAmountSheet('discount') : undefined} />;
              }
              if (row.key === 'deposit') {
                return <DetailRow key={row.key} row={row} hint="Kaporayı düzenle" onPress={writable ? () => setAmountSheet('deposit') : undefined} />;
              }
              return (
                <DetailRow
                  hint="Ödemeyi düzelt"
                  key={row.paymentId ?? row.key}
                  row={row}
                  onPress={writable && payment !== undefined ? () => setSheet({ payment }) : undefined}
                />
              );
            })}
        </View>
      </View>
      {sheet !== null && writable && <PaymentSheet orderId={order.id} payment={sheet.payment} onClose={() => setSheet(null)} />}
      {amountSheet === 'discount' && canDiscount && <DiscountSheet order={order} onClose={() => setAmountSheet(null)} />}
      {amountSheet === 'deposit' && writable && <DepositSheet order={order} onClose={() => setAmountSheet(null)} />}
    </JobSection>
  );
}
