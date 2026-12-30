import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { monthlySeries } from '@shared/domain/accounting';
import { deliveryDateFromPicker } from '@shared/domain/orderSummary';
import { compactAmount, formatMoney } from '@shared/domain/pricing';
import { buildReport, formatReportRange, RECEIVED_ADVANCE_LABEL, RECEIVED_COMPLETED_LABEL, reportPresetRange, type ReportPreset } from '@shared/domain/report';
import { AppText } from '../../../components/ui/AppText';
import { useMeasurementStore } from '../../../store/measurementStore';
import { TOUCH } from '../../../theme/layout';
import { barPercent, monthLabel, monthTitle } from '../../report/monthlyChartLabels';
import { PhoneHeader } from '../PhoneHeader';
import { JobSection } from '../job/JobSection';

const PRESETS: { value: ReportPreset; label: string }[] = [
  { value: 'thisMonth', label: 'Bu Ay' },
  { value: 'lastMonth', label: 'Geçen Ay' },
];
const CHART_MONTHS = 6;
/** Sütun alanının yüksekliği (dp). */
const CHART_HEIGHT = 120;

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View className="grow gap-1 rounded-[14px] border border-line bg-white p-3" style={{ flexBasis: '46%' }}>
      <AppText className="font-sans-semibold text-[13px] text-text-secondary">{label}</AppText>
      <AppText className="font-num-bold text-[20px]">{value}</AppText>
    </View>
  );
}

function Card({ children }: { children: ReactNode }) {
  return <View className="rounded-[14px] border border-line bg-white p-3">{children}</View>;
}

/** Sade rapor (panelin telefon görünümü): beş rakam, son 6 ayın cirosu, ödeme türleri. Salt okunur. */
export function PhoneReportScreen() {
  const orders = useMeasurementStore((state) => state.orders);
  const today = deliveryDateFromPicker(new Date());
  const [preset, setPreset] = useState<ReportPreset>('thisMonth');
  const range = useMemo(() => reportPresetRange(preset, today), [preset, today]);
  const report = useMemo(() => buildReport({ orders, range, today }), [orders, range, today]);
  const months = useMemo(() => monthlySeries(orders, today, CHART_MONTHS), [orders, today]);
  const max = Math.max(...months.map((point) => point.revenue));
  const missing = report.revenue.missingPriceOrderCount;

  return (
    <View className="flex-1 bg-surface">
      <PhoneHeader title="Rapor" subtitle={formatReportRange(range)} />
      <ScrollView contentContainerStyle={{ gap: 16, padding: 16 }}>
        <View className="flex-row gap-2">
          {PRESETS.map((option) => {
            const selected = preset === option.value;
            return (
              <Pressable
                key={option.value}
                onPress={() => setPreset(option.value)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                className={`flex-1 items-center justify-center rounded-xl ${selected ? 'bg-primary' : 'border-[1.5px] border-line-strong bg-white'}`}
                style={{ minHeight: TOUCH.rowMin }}
              >
                <AppText className={`font-sans-bold text-[15px] ${selected ? 'text-white' : 'text-text'}`}>{option.label}</AppText>
              </Pressable>
            );
          })}
        </View>

        <View className="flex-row flex-wrap gap-2">
          <Stat label="Ciro" value={formatMoney(report.revenue.total)} />
          <Stat label="Alınan Ödeme" value={formatMoney(report.received.total)} />
          <Stat label="Açık Alacak (bugün)" value={formatMoney(report.pending.total)} />
          <Stat label="Açık İşler (bugün)" value={String(report.open.total)} />
          <Stat label={`Devam eden işler (${report.ongoing.orderCount}), kalan`} value={formatMoney(report.ongoing.total)} />
        </View>
        <Card>
          {[
            { label: RECEIVED_COMPLETED_LABEL, amount: report.received.completed },
            { label: RECEIVED_ADVANCE_LABEL, amount: report.received.advance },
          ].map((entry) => (
            <View key={entry.label} className="flex-row justify-between gap-3 py-1.5">
              <AppText className="shrink text-[15px] text-text-secondary">{entry.label}</AppText>
              <AppText className="font-sans-bold text-[15px]">{formatMoney(entry.amount)}</AppText>
            </View>
          ))}
        </Card>
        {missing > 0 && <AppText className="font-sans-semibold text-[14px] text-eksik-dark">{`${missing} işte fiyat eksik`}</AppText>}

        <JobSection title="Aylık Satış">
          <Card>
            <View className="flex-row gap-1">
              {months.map((point) => {
                const selected = point.month === range.from.slice(0, 7);
                return (
                  <View
                    key={point.month}
                    className="flex-1 items-center gap-1"
                    accessible
                    accessibilityLabel={`${monthTitle(point.month)}: ${formatMoney(point.revenue)}`}
                  >
                    <AppText numberOfLines={1} className="font-sans-semibold text-[11px] text-text-secondary">
                      {compactAmount(point.revenue)}
                    </AppText>
                    <View className="w-full justify-end px-1" style={{ height: CHART_HEIGHT }}>
                      <View className={`rounded-t-md ${selected ? 'bg-primary' : 'bg-primary-light'}`} style={{ height: `${barPercent(point.revenue, max)}%` }} />
                    </View>
                    <AppText className={`text-[12px] ${selected ? 'font-sans-bold text-text' : 'font-sans-medium text-text-muted'}`}>
                      {monthLabel(point.month)}
                    </AppText>
                  </View>
                );
              })}
            </View>
            <AppText className="pt-2 text-[12px] text-text-muted">B: bin TL</AppText>
          </Card>
        </JobSection>

        <JobSection title="Ödeme türleri">
          {report.received.byMethod.length === 0 ? (
            <AppText variant="subtitle">Bu aralıkta alınan ödeme yok.</AppText>
          ) : (
            <Card>
              {report.received.byMethod.map((entry) => (
                <View key={entry.key} className="flex-row justify-between gap-3 py-1.5">
                  <AppText className="shrink text-[15px] text-text-secondary">{entry.label}</AppText>
                  <AppText className="font-sans-bold text-[15px]">{formatMoney(entry.amount)}</AppText>
                </View>
              ))}
            </Card>
          )}
        </JobSection>
      </ScrollView>
    </View>
  );
}
