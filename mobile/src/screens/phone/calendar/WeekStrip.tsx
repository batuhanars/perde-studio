import { useMemo } from 'react';
import { PanResponder, Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { TOUCH } from '../../../theme/layout';
import { dayTitle } from '../today/todayText';
import { WEEKDAY_SHORT, weekDays, weekTitle } from './week';

/** Kaydırmanın hafta değiştirmesi için en az yol (dp). */
const SWIPE_MIN = 48;

interface WeekStripProps {
  selected: string;
  today: string;
  /** O günde kayıt ya da teslim var: nokta. */
  marked: ReadonlySet<string>;
  onSelect: (day: string) => void;
  onShift: (weeks: 1 | -1) => void;
  onToday: () => void;
}

function Arrow({ icon, label, onPress }: { icon: 'chevron-left' | 'chevron-right'; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      className="items-center justify-center rounded-xl border border-line-strong bg-white"
      style={{ width: TOUCH.rowMin, height: TOUCH.rowMin }}
    >
      <MaterialIcons name={icon} size={22} className="text-text-secondary" />
    </Pressable>
  );
}

/** Pazartesi başlayan hafta şeridi: okla ya da kaydırarak hafta değişir. Ay tablosu yok. */
export function WeekStrip({ selected, today, marked, onSelect, onShift, onToday }: WeekStripProps) {
  const swipe = useMemo(
    () =>
      PanResponder.create({
        // Yalnız belirgin yatay hareket alınır: güne dokunma ve dikey kaydırma etkilenmez.
        onMoveShouldSetPanResponderCapture: (_event, gesture) => Math.abs(gesture.dx) > 12 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 2,
        onPanResponderRelease: (_event, gesture) => {
          if (Math.abs(gesture.dx) >= SWIPE_MIN) onShift(gesture.dx < 0 ? 1 : -1);
        },
      }),
    [onShift]
  );

  return (
    <View className="gap-2 border-b border-line bg-white px-2 pb-2 pt-1">
      <View className="flex-row items-center gap-2">
        <Arrow icon="chevron-left" label="Önceki hafta" onPress={() => onShift(-1)} />
        <AppText className="flex-1 text-center font-sans-bold text-[15px]">{weekTitle(selected)}</AppText>
        <Pressable
          onPress={onToday}
          accessibilityRole="button"
          className="items-center justify-center rounded-xl border border-line-strong bg-white px-3"
          style={{ minHeight: TOUCH.rowMin }}
        >
          <AppText className="font-sans-bold text-[14px]">Bugün</AppText>
        </Pressable>
        <Arrow icon="chevron-right" label="Sonraki hafta" onPress={() => onShift(1)} />
      </View>
      <View className="flex-row gap-1" {...swipe.panHandlers}>
        {weekDays(selected).map((day, index) => {
          const active = day === selected;
          return (
            <Pressable
              key={day}
              onPress={() => onSelect(day)}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
              accessibilityLabel={`${dayTitle(day)}${marked.has(day) ? ', kayıt var' : ''}`}
              className={`flex-1 items-center gap-0.5 rounded-xl py-1.5 ${active ? 'bg-primary' : day === today ? 'bg-primary-light' : ''}`}
              style={{ minHeight: TOUCH.fieldHeight }}
            >
              <AppText className={`font-sans-medium text-[12px] ${active ? 'text-white' : 'text-text-muted'}`}>{WEEKDAY_SHORT[index]}</AppText>
              <AppText className={`font-num-bold text-[18px] ${active ? 'text-white' : 'text-text'}`}>{Number(day.slice(8))}</AppText>
              <View className={`h-1.5 w-1.5 rounded-full ${marked.has(day) ? (active ? 'bg-white' : 'bg-primary') : ''}`} />
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
