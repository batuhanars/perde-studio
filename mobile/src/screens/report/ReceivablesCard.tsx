import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';

import { receivables, topReceivables } from '@shared/domain/accounting';
import { formatOrderNumber } from '@shared/domain/order';
import { formatMoney } from '@shared/domain/pricing';
import { AppText } from '../../components/ui/AppText';
import { useCustomerStore } from '../../store/customerStore';
import { useMeasurementStore } from '../../store/measurementStore';
import { TOUCH } from '../../theme/layout';

/** Kapalıyken görünen satır sayısı; liste büyüyünce rapor uzamasın. */
const VISIBLE_ROWS = 5;

const waitingText = (days: number) => (days === 0 ? 'bugün tamamlandı' : `${days} gündür bekliyor`);

/** Kimde ne kaldı: bugün itibarıyla kalanı olan işler, büyükten küçüğe. Hesap telefonla ve panelle aynı (shared). */
export function ReceivablesCard({ today }: { today: string }) {
  const router = useRouter();
  const orders = useMeasurementStore((state) => state.orders);
  const customers = useCustomerStore((state) => state.customers);
  const [expanded, setExpanded] = useState(false);

  const debts = useMemo(() => receivables(orders, customers, today), [orders, customers, today]);
  const rows = topReceivables(debts, expanded ? debts.orderCount : VISIBLE_ROWS);

  return (
    <View className="gap-3 rounded-[18px] border border-line bg-white p-5">
      <AppText variant="body" className="font-sans-semibold text-[15px] text-text-secondary">
        Alacaklar
      </AppText>
      {debts.orderCount === 0 ? (
        <AppText variant="body" className="text-[15px] text-text-label">
          Bekleyen ödeme yok.
        </AppText>
      ) : (
        <View>
          {rows.map((job) => (
            <Pressable
              key={job.orderId}
              onPress={() => router.push(`/orders/${job.orderId}/summary`)}
              accessibilityRole="button"
              accessibilityLabel={`${job.customerName ?? 'İsimsiz müşteri'}, kalan ${formatMoney(job.remaining)}`}
              className="flex-row items-center gap-3 border-b border-line py-2"
              style={{ minHeight: TOUCH.fieldHeight }}
            >
              <View className="flex-1">
                <AppText variant="body" className="font-sans-bold text-[16px] text-text">
                  {job.customerName ?? '—'}
                </AppText>
                <AppText variant="body" className="text-[13px] text-text-label">
                  {`İş ${formatOrderNumber(job.number)} · ${waitingText(job.waitingDays)}`}
                </AppText>
              </View>
              <AppText variant="body" className="font-sans-bold text-[18px] text-text">
                {formatMoney(job.remaining)}
              </AppText>
            </Pressable>
          ))}
        </View>
      )}
      {debts.orderCount > VISIBLE_ROWS && (
        <Pressable
          onPress={() => setExpanded((value) => !value)}
          accessibilityRole="button"
          className="items-center justify-center rounded-xl border-[1.5px] border-line-strong bg-white px-5"
          style={{ height: TOUCH.fieldHeight }}
        >
          <AppText variant="body" className="font-sans-bold text-base text-text">
            {expanded ? 'Daha Az Göster' : `Tümünü Göster (${debts.orderCount})`}
          </AppText>
        </Pressable>
      )}
    </View>
  );
}
