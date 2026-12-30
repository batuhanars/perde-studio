import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, View } from 'react-native';

import { monthlySeries } from '@shared/domain/accounting';
import type { DateRange } from '@shared/domain/archiveSearch';
import { buildReport, formatReportRange, reportPresetRange, type ReportPreset, RECEIVED_ADVANCE_LABEL, RECEIVED_COMPLETED_LABEL } from '@shared/domain/report';
import { ON_HOLD_LABEL } from '@shared/domain/order';
import { deliveryDateFromPicker } from '@shared/domain/orderSummary';
import { formatCount, formatMoney } from '@shared/domain/pricing';
import { AppText } from '../../components/ui/AppText';
import { useMeasurementStore } from '../../store/measurementStore';
import { TOUCH } from '../../theme/layout';
import { DateRangeChip } from '../customers/components/DateRangeChip';
import { ScreenTopBar } from '../shell/ScreenTopBar';
import { MonthlyChart } from './MonthlyChart';
import { barPercent } from './monthlyChartLabels';
import { ReceivablesCard } from './ReceivablesCard';

const PRESETS: { value: ReportPreset; label: string }[] = [
  { value: 'thisMonth', label: 'Bu ay' },
  { value: 'lastMonth', label: 'Geçen ay' },
  { value: 'thisYear', label: 'Bu yıl' },
];

/** Aylık grafikteki ay sayısı (panelin ana sayfasıyla aynı). */
const CHART_MONTHS = 12;

/** Kartın asgari genişliği (oran değil taban): dar ekranda kartlar alt alta sarar. */
const CARD_BASIS = TOUCH.rowMin * 6;

function Card({ title, subtitle, children }: { title: string; subtitle?: string; children: ReactNode }) {
  return (
    <View className="grow gap-2 rounded-[18px] border border-line bg-white p-5" style={{ flexBasis: CARD_BASIS }}>
      <AppText variant="body" className="font-sans-semibold text-[15px] text-text-secondary">
        {title}
      </AppText>
      {children}
      {subtitle !== undefined && (
        <AppText variant="body" className="text-[13px] text-text-label">
          {subtitle}
        </AppText>
      )}
    </View>
  );
}

function Big({ children }: { children: string }) {
  return (
    <AppText variant="body" className="font-sans-bold text-[28px] text-text">
      {children}
    </AppText>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View className="flex-row items-center justify-between gap-3">
      <AppText variant="body" className="shrink text-[15px] text-text-secondary">
        {label}
      </AppText>
      <AppText variant="body" className="font-sans-semibold text-[15px] text-text">
        {value}
      </AppText>
    </View>
  );
}

/**
 * Rapor ekranı (Teslim Revize BL): salt okunur; hesap `buildReport` (shared), bellekte store'daki işlerden.
 * Aralık yalnız ciro ve alınan parayı etkiler; bekleyen tahsilat ve açık işler "bugün itibarıyla".
 */
export function ReportScreen() {
  const orders = useMeasurementStore((state) => state.orders);
  const today = deliveryDateFromPicker(new Date());
  const [preset, setPreset] = useState<ReportPreset | 'custom'>('thisMonth');
  const [customRange, setCustomRange] = useState<DateRange | null>(null);

  const range = useMemo(
    () => (preset === 'custom' && customRange !== null ? customRange : reportPresetRange(preset === 'custom' ? 'thisMonth' : preset, today)),
    [preset, customRange, today],
  );
  const report = useMemo(() => buildReport({ orders, range, today }), [orders, range, today]);
  const months = useMemo(() => monthlySeries(orders, today, CHART_MONTHS), [orders, today]);

  function chooseCustom(next: DateRange | null) {
    setCustomRange(next);
    setPreset(next === null ? 'thisMonth' : 'custom');
  }

  const { revenue, received, pending, ongoing, open, topTypes } = report;

  return (
    <View className="flex-1">
      <ScreenTopBar title="Rapor" subtitle={formatReportRange(range)} />
      <ScrollView contentContainerClassName="gap-5 p-6">
        <View className="flex-row flex-wrap items-center gap-3">
          {PRESETS.map((option) => {
            const selected = preset === option.value;
            return (
              <Pressable
                key={option.value}
                onPress={() => setPreset(option.value)}
                accessibilityRole="button"
                accessibilityLabel={`Aralık: ${option.label}`}
                accessibilityState={{ selected }}
                className={selected ? 'items-center justify-center rounded-xl bg-primary px-5' : 'items-center justify-center rounded-xl border-[1.5px] border-line-strong bg-white px-5'}
                style={{ height: TOUCH.fieldHeight }}
              >
                <AppText variant="body" className={selected ? 'font-sans-bold text-base text-white' : 'font-sans-bold text-base text-text'}>
                  {option.label}
                </AppText>
              </Pressable>
            );
          })}
          <DateRangeChip range={preset === 'custom' ? customRange : null} onChange={chooseCustom} />
        </View>

        <View className="flex-row flex-wrap gap-4">
          <Card
            title="Ciro"
            subtitle={revenue.missingPriceOrderCount > 0 ? `${revenue.missingPriceOrderCount} işte fiyatı eksik ürün var` : undefined}
          >
            <Big>{formatMoney(revenue.total)}</Big>
            <AppText variant="body" className="text-[15px] text-text-secondary">
              {`${revenue.orderCount} tamamlanmış iş`}
            </AppText>
          </Card>

          <Card title="Alınan Para">
            <Big>{formatMoney(received.total)}</Big>
            <Line label={RECEIVED_COMPLETED_LABEL} value={formatMoney(received.completed)} />
            <Line label={RECEIVED_ADVANCE_LABEL} value={formatMoney(received.advance)} />
            {received.byMethod.length > 0 && (
              <AppText variant="label" className="mt-2">
                Ödeme türüne göre
              </AppText>
            )}
            {received.byMethod.map((entry) => (
              <View key={entry.key} className="gap-1.5">
                <Line label={entry.label} value={formatMoney(entry.amount)} />
                <View className="h-1.5 overflow-hidden rounded-full bg-primary-light">
                  <View className="h-full rounded-full bg-primary" style={{ width: `${barPercent(entry.amount, received.total)}%` }} />
                </View>
              </View>
            ))}
          </Card>

          <Card title="Bekleyen Tahsilat" subtitle="Bugün itibarıyla">
            <Big>{formatMoney(pending.total)}</Big>
            <AppText variant="body" className="text-[15px] text-text-secondary">
              {`${pending.orderCount} işte`}
            </AppText>
          </Card>
        </View>

        <ReceivablesCard today={today} />

        <MonthlyChart points={months} />

        <View className="flex-row flex-wrap gap-4">
          <Card title="Devam eden işler" subtitle="Bugün itibarıyla">
            <Big>{String(ongoing.orderCount)}</Big>
            <Line label="Kalan" value={formatMoney(ongoing.total)} />
          </Card>

          <Card title="Açık İşler" subtitle="Bugün itibarıyla">
            <Big>{String(open.total)}</Big>
            <Line label="Taslak" value={String(open.draft)} />
            <Line label="Ölçü alınıyor" value={String(open.measuring)} />
            <Line label="Eksik ölçü var" value={String(open.missing)} />
            <Line label={ON_HOLD_LABEL} value={String(open.onHold)} />
            <Line label="Bu aralıkta iptal" value={String(open.cancelledInRange)} />
          </Card>
        </View>

        <View className="gap-3 rounded-[18px] border border-line bg-white p-5">
          <AppText variant="body" className="font-sans-semibold text-[15px] text-text-secondary">
            En Çok Satan Ürünler
          </AppText>
          {topTypes.length === 0 ? (
            <AppText variant="body" className="text-[15px] text-text-label">
              Bu aralıkta tamamlanmış iş yok.
            </AppText>
          ) : (
            <View className="gap-2">
              <View className="flex-row gap-3 border-b border-line pb-2">
                <AppText variant="body" className="flex-[2] font-sans-semibold text-[13px] text-text-label">
                  Tür
                </AppText>
                <AppText variant="body" className="flex-1 text-right font-sans-semibold text-[13px] text-text-label">
                  Adet
                </AppText>
                <AppText variant="body" className="flex-[2] text-right font-sans-semibold text-[13px] text-text-label">
                  Tutar
                </AppText>
              </View>
              {topTypes.map((row) => (
                <View key={row.type} className="flex-row gap-3" style={{ minHeight: TOUCH.rowMin * 0.8 }}>
                  <AppText variant="body" className="flex-[2] text-[16px] text-text">
                    {row.label}
                  </AppText>
                  <AppText variant="body" className="flex-1 text-right text-[16px] text-text">
                    {formatCount(row.count)}
                  </AppText>
                  <AppText variant="body" className="flex-[2] text-right font-sans-semibold text-[16px] text-text">
                    {formatMoney(row.amount)}
                  </AppText>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}
