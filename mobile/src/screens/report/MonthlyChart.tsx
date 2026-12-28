import { useState } from 'react';
import { Pressable, View } from 'react-native';

import type { MonthPoint } from '@shared/domain/accounting';
import { formatMoney } from '@shared/domain/pricing';
import { AppText } from '../../components/ui/AppText';
import { TOUCH } from '../../theme/layout';
import { barPercent, monthLabel, monthTitle } from './monthlyChartLabels';

/** Çubuk alanı yüksekliği (dokunma boyunun katı, ekran genişliğinden bağımsız). */
const CHART_HEIGHT = TOUCH.rowMin * 4;

function Legend({ tone, label, value }: { tone: string; label: string; value: string }) {
  return (
    <View className="flex-row items-center gap-2">
      <View className={`h-3 w-3 rounded-[3px] ${tone}`} />
      <AppText variant="body" className="text-[15px] text-text-secondary">
        {label}
      </AppText>
      <AppText variant="body" className="font-sans-bold text-[17px] text-text">
        {value}
      </AppText>
    </View>
  );
}

/** Son ayların cirosu ve alınan parası; aya dokununca üstte o ayın tutarları yazar. Aralık seçiminden bağımsız. */
export function MonthlyChart({ points }: { points: MonthPoint[] }) {
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null);
  const selected = points.find((point) => point.month === selectedMonth) ?? points[points.length - 1];
  const max = Math.max(...points.flatMap((point) => [point.revenue, point.received]));

  if (max <= 0) {
    return (
      <View className="gap-2 rounded-[18px] border border-line bg-white p-5">
        <AppText variant="body" className="font-sans-semibold text-[15px] text-text-secondary">
          Son 12 Ay
        </AppText>
        <AppText variant="body" className="text-[15px] text-text-muted">
          Son 12 ayda tutarı olan iş ya da ödeme yok.
        </AppText>
      </View>
    );
  }

  return (
    <View className="gap-4 rounded-[18px] border border-line bg-white p-5">
      <View className="flex-row flex-wrap items-center justify-between gap-x-6 gap-y-2">
        <View>
          <AppText variant="body" className="font-sans-semibold text-[15px] text-text-secondary">
            Son 12 Ay
          </AppText>
          <AppText variant="body" className="text-[13px] text-text-muted">
            Tutarları görmek için aya dokunun
          </AppText>
        </View>
        <View className="flex-row flex-wrap items-center gap-x-6 gap-y-1" accessibilityLiveRegion="polite">
          <AppText variant="body" className="font-sans-semibold text-[15px] text-text">
            {monthTitle(selected.month)}
          </AppText>
          <Legend tone="bg-primary" label="Ciro" value={formatMoney(selected.revenue)} />
          <Legend tone="bg-chip-accent" label="Alınan Para" value={formatMoney(selected.received)} />
        </View>
      </View>

      <View className="flex-row">
        {points.map((point) => {
          const active = point.month === selected.month;
          return (
            <Pressable
              key={point.month}
              onPress={() => setSelectedMonth(point.month)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${monthTitle(point.month)}: ciro ${formatMoney(point.revenue)}, alınan para ${formatMoney(point.received)}`}
              className={`flex-1 gap-1.5 rounded-xl px-1 pb-1.5 pt-2 ${active ? 'bg-primary-light' : ''}`}
            >
              <View className="flex-row items-end justify-center gap-1 border-b border-line" style={{ height: CHART_HEIGHT }}>
                <View className="w-[32%] rounded-t-[4px] bg-primary" style={{ height: `${barPercent(point.revenue, max)}%` }} />
                <View className="w-[32%] rounded-t-[4px] bg-chip-accent" style={{ height: `${barPercent(point.received, max)}%` }} />
              </View>
              <AppText
                variant="body"
                numberOfLines={1}
                className={`text-center text-[14px] ${active ? 'font-sans-bold text-primary' : 'text-text-secondary'}`}
              >
                {monthLabel(point.month)}
              </AppText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
