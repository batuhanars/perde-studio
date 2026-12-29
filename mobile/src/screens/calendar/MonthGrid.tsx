import { useState } from 'react';
import { type LayoutChangeEvent, Pressable, View } from 'react-native';

import { AppText } from '../../components/ui/AppText';
import { MaterialIcons } from '../../components/ui/Icon';
import { dayTitle } from '../phone/today/todayText';
import { maxCellItems, type MonthCellItem, splitCellItems } from './monthItems';

const WEEKDAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'] as const;
const WEEK = WEEKDAYS.length;

interface MonthGridProps {
  month: string;
  today: string;
  selected: string;
  /** `monthGridDays(month)`: pazartesi başlayan tam haftalar. */
  days: readonly string[];
  itemsByDay: Readonly<Record<string, MonthCellItem[]>>;
  onSelect: (day: string) => void;
}

/** Ay tablosu: güne dokununca o gün seçilir; sığmayan kayıt "+N" olur (tamamı yandaki listede). */
export function MonthGrid({ month, today, selected, days, itemsByDay, onSelect }: MonthGridProps) {
  const [height, setHeight] = useState(0);
  const weeks = days.length / WEEK;
  const max = maxCellItems(height / weeks);

  return (
    <View className="flex-1 overflow-hidden rounded-[14px] border border-line bg-white">
      <View className="flex-row border-b border-line bg-surface-alt">
        {WEEKDAYS.map((name) => (
          <AppText key={name} className="flex-1 py-2 text-center font-sans-bold text-[12.5px] text-text-muted">
            {name}
          </AppText>
        ))}
      </View>
      <View className="flex-1" onLayout={(event: LayoutChangeEvent) => setHeight(event.nativeEvent.layout.height)}>
        {Array.from({ length: weeks }, (_, week) => (
          <View key={week} className={`flex-1 flex-row ${week < weeks - 1 ? 'border-b border-line' : ''}`}>
            {days.slice(week * WEEK, (week + 1) * WEEK).map((day, index) => {
              const items = itemsByDay[day] ?? [];
              const { shown, hidden } = splitCellItems(items, max);
              const active = day === selected;
              return (
                <Pressable
                  key={day}
                  onPress={() => onSelect(day)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={items.length > 0 ? `${dayTitle(day)}, ${items.length} kayıt` : dayTitle(day)}
                  className={`flex-1 gap-0.5 overflow-hidden p-1 ${index < WEEK - 1 ? 'border-r border-line' : ''} ${active ? 'bg-primary-light' : ''}`}
                >
                  <View className={`h-6 w-6 items-center justify-center rounded-full ${day === today ? 'bg-primary' : ''}`}>
                    <AppText
                      className={`font-num-bold text-[15px] ${day === today ? 'text-white' : day.startsWith(month) ? 'text-text' : 'text-text-label'}`}
                    >
                      {Number(day.slice(8))}
                    </AppText>
                  </View>
                  {shown.map((item) => (
                    <View key={item.key} className={`flex-row items-center gap-1 rounded px-1 ${item.box} ${item.done ? 'opacity-50' : ''}`}>
                      <MaterialIcons name={item.icon} size={11} className={item.ink} />
                      <AppText numberOfLines={1} className={`flex-1 font-sans-semibold text-[12px] ${item.ink}`}>
                        {item.text}
                      </AppText>
                    </View>
                  ))}
                  {hidden > 0 && <AppText className="px-1 font-sans-bold text-[12px] text-text-muted">{`+${hidden}`}</AppText>}
                </Pressable>
              );
            })}
          </View>
        ))}
      </View>
    </View>
  );
}
