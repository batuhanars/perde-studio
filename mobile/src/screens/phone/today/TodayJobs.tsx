import { useRouter } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, View } from 'react-native';

import { receivables, topReceivables, upcomingDeliveries } from '@shared/domain/accounting';
import { formatOrderNumber } from '@shared/domain/order';
import { formatMoney } from '@shared/domain/pricing';
import { notInShopCount, orderSupplyCounts } from '@shared/domain/supplyStatus';
import { formatDayKey } from '@shared/documents/accountingExport';
import { AppText } from '../../../components/ui/AppText';
import { useCustomerStore } from '../../../store/customerStore';
import { useMeasurementStore } from '../../../store/measurementStore';
import { TOUCH } from '../../../theme/layout';
import { CollapsibleSection } from '../CollapsibleSection';
import { dayBox } from './todayText';

const UPCOMING_DAYS = 14;
const TOP_RECEIVABLES = 3;

const isUrgent = (row: { daysLeft: number; missing: number }) => row.daysLeft < 0 || row.missing > 0;

/** Yaklaşan teslimler (tarihi geçenler üstte) ve en büyük alacaklar; hesap `shared/domain/accounting`de. */
export function TodayJobs({ today, showMoney }: { today: string; showMoney: boolean }) {
  const router = useRouter();
  const orders = useMeasurementStore((state) => state.orders);
  const customers = useCustomerStore((state) => state.customers);

  const deliveries = useMemo(() => {
    const byId = new Map(orders.map((order) => [order.id, order]));
    return upcomingDeliveries(orders, customers, today, UPCOMING_DAYS).map((row) => {
      const counts = orderSupplyCounts(byId.get(row.orderId)!);
      return { ...row, products: counts.total, missing: notInShopCount(counts) };
    });
  }, [orders, customers, today]);
  // PIN'in gizlediği para ana sayfadan görünmesin: kapalıyken hesaplanmaz da.
  const debts = useMemo(() => (showMoney ? receivables(orders, customers, today) : null), [showMoney, orders, customers, today]);

  const open = (orderId: string) => router.push(`/orders/${orderId}/summary`);

  return (
    <>
      <CollapsibleSection
        id="today.deliveries"
        title="Yaklaşan teslimler"
        count={deliveries.length}
        urgent={deliveries.some(isUrgent)}
      >
        {deliveries.length === 0 && <AppText variant="subtitle">14 gün içinde teslim yok.</AppText>}
        {deliveries.map((row) => {
          const box = dayBox(row.daysLeft);
          const urgent = isUrgent(row);
          return (
            <Pressable
              key={row.orderId}
              onPress={() => open(row.orderId)}
              accessibilityRole="button"
              className="flex-row items-center gap-3 border-b border-line py-2"
              style={{ minHeight: TOUCH.fieldHeight }}
            >
              <View className={`min-w-[58px] items-center rounded-xl px-1.5 py-1.5 ${urgent ? 'bg-eksik-bg' : 'bg-primary-light'}`}>
                <AppText className={`font-num-bold ${box.unit === null ? 'text-[15px]' : 'text-[20px]'} ${urgent ? 'text-eksik-dark' : 'text-primary'}`}>
                  {box.value}
                </AppText>
                {box.unit !== null && (
                  <AppText className={`font-sans-semibold text-[11px] ${urgent ? 'text-eksik-dark' : 'text-primary'}`}>{box.unit}</AppText>
                )}
              </View>
              <View className="flex-1">
                <AppText className="font-sans-bold text-[16px]">{row.customerName ?? '—'}</AppText>
                {row.products > 0 && (
                  <AppText className={`font-sans-medium text-[13.5px] ${row.missing > 0 ? 'text-eksik-dark' : 'text-text-muted'}`}>
                    {row.missing > 0 ? `${row.missing} ürün mağazada değil` : 'Bütün ürünler mağazada'}
                  </AppText>
                )}
              </View>
              <View className="items-end">
                <AppText variant="subtitle">{formatDayKey(row.deliveryDate).slice(0, 5)}</AppText>
                <AppText variant="subtitle">{formatOrderNumber(row.number)}</AppText>
              </View>
            </Pressable>
          );
        })}
      </CollapsibleSection>

      {debts !== null && (
        <CollapsibleSection id="today.receivables" title="Alacaklar" count={debts.orderCount}>
          {debts.orderCount === 0 ? (
            <AppText variant="subtitle">Bekleyen ödeme yok.</AppText>
          ) : (
            <AppText className="font-num-bold text-[24px]">{formatMoney(debts.total)}</AppText>
          )}
          {topReceivables(debts, TOP_RECEIVABLES).map((job) => (
            <Pressable
              key={job.orderId}
              onPress={() => open(job.orderId)}
              accessibilityRole="button"
              className="flex-row items-center gap-3 border-b border-line py-2"
              style={{ minHeight: TOUCH.fieldHeight }}
            >
              <View className="flex-1">
                <AppText className="font-sans-bold text-[16px]">{job.customerName ?? '—'}</AppText>
                <AppText variant="subtitle">{`İş ${formatOrderNumber(job.number)}`}</AppText>
              </View>
              <AppText className="font-num-bold text-[18px]">{formatMoney(job.remaining)}</AppText>
            </Pressable>
          ))}
        </CollapsibleSection>
      )}
    </>
  );
}
