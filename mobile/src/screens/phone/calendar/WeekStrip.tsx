import { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, type NativeScrollEvent, type NativeSyntheticEvent, Pressable, useWindowDimensions, View } from 'react-native';

import { deliveryDateFromPicker, deliveryDateToPickerValue } from '@shared/domain/orderSummary';
import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { addDays } from '../../../store/calendarStore';
import { TOUCH } from '../../../theme/layout';
import { dayTitle } from '../today/todayText';
import { WEEKDAY_SHORT, weekDays, weeksBetween, weekTitle } from './week';

/** Bugünün iki yanında kaydırılabilen hafta sayısı. */
const WEEKS_EACH_SIDE = 104;
const WEEK_INDEXES = Array.from({ length: WEEKS_EACH_SIDE * 2 + 1 }, (_, index) => index);

interface WeekStripProps {
  selected: string;
  today: string;
  /** O günde kayıt ya da teslim var: nokta. */
  isMarked: (day: string) => boolean;
  onSelect: (day: string) => void;
}

const Week = memo(function Week({ first, width, selected, today, isMarked, onSelect }: WeekStripProps & { first: string; width: number }) {
  return (
    <View className="flex-row gap-1 px-2" style={{ width }}>
      {weekDays(first).map((day, index) => {
        const active = day === selected;
        const marked = isMarked(day);
        return (
          <Pressable
            key={day}
            onPress={() => onSelect(day)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
            accessibilityLabel={`${dayTitle(day)}${marked ? ', kayıt var' : ''}`}
            className={`flex-1 items-center gap-0.5 rounded-xl py-1.5 ${active ? 'bg-primary' : day === today ? 'bg-primary-light' : ''}`}
            style={{ minHeight: TOUCH.fieldHeight }}
          >
            <AppText className={`font-sans-medium text-[12px] ${active ? 'text-white' : 'text-text-muted'}`}>{WEEKDAY_SHORT[index]}</AppText>
            <AppText className={`font-num-bold text-[18px] ${active ? 'text-white' : 'text-text'}`}>{Number(day.slice(8))}</AppText>
            <View className={`h-1.5 w-1.5 rounded-full ${marked ? (active ? 'bg-white' : 'bg-primary') : ''}`} />
          </Pressable>
        );
      })}
    </View>
  );
});

/** Pazartesi başlayan hafta şeridi: parmakla kayar, haftaya oturur ve aynı haftanın gününü seçer. Ay tablosu yok. */
export function WeekStrip({ selected, today, isMarked, onSelect }: WeekStripProps) {
  const { width } = useWindowDimensions();
  const list = useRef<FlatList<number>>(null);
  const [origin] = useState(today);
  const target = Math.min(Math.max(weeksBetween(origin, selected) + WEEKS_EACH_SIDE, 0), WEEKS_EACH_SIDE * 2);
  const shown = useRef(target);

  // Seçim başka yerden değişince (Bugün, kaydedilen randevunun günü) şerit de oraya gider.
  useEffect(() => {
    if (shown.current === target) return;
    const near = Math.abs(shown.current - target) <= 3;
    shown.current = target;
    list.current?.scrollToIndex({ index: target, animated: near });
  }, [target]);

  /** Uzak güne tek seferde gitmek için sistemin ay takvimi; şeridin sınırları dışı seçilemez. */
  function pickDate() {
    DateTimePickerAndroid.open({
      value: deliveryDateToPickerValue(selected) ?? new Date(),
      mode: 'date',
      minimumDate: deliveryDateToPickerValue(addDays(origin, -WEEKS_EACH_SIDE * 7)) ?? undefined,
      maximumDate: deliveryDateToPickerValue(addDays(origin, WEEKS_EACH_SIDE * 7)) ?? undefined,
      onChange: (event: DateTimePickerEvent, date?: Date) => {
        if (event.type === 'set' && date !== undefined) onSelect(deliveryDateFromPicker(date));
      },
    });
  }

  function settle(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const index = Math.round(event.nativeEvent.contentOffset.x / width);
    const weeks = index - shown.current;
    if (weeks === 0) return;
    shown.current = index;
    onSelect(addDays(selected, weeks * 7));
  }

  const renderItem = useCallback(
    ({ item }: { item: number }) => (
      <Week first={addDays(origin, (item - WEEKS_EACH_SIDE) * 7)} width={width} selected={selected} today={today} isMarked={isMarked} onSelect={onSelect} />
    ),
    [origin, width, selected, today, isMarked, onSelect]
  );
  const getItemLayout = useMemo(() => (_data: unknown, index: number) => ({ length: width, offset: width * index, index }), [width]);

  return (
    <View className="gap-1 border-b border-line bg-white pb-2 pt-1">
      <View className="flex-row items-center px-4" style={{ minHeight: TOUCH.rowMin }}>
        <View className="flex-1 flex-row">
          <Pressable
            onPress={pickDate}
            accessibilityRole="button"
            accessibilityLabel={`${weekTitle(selected)}, tarih seç`}
            className="flex-row items-center gap-1 pr-3"
            style={{ minHeight: TOUCH.rowMin }}
          >
            <AppText className="font-sans-bold text-[16px]">{weekTitle(selected)}</AppText>
            <MaterialIcons name="expand-more" size={22} className="text-text-secondary" />
          </Pressable>
        </View>
        {selected !== today && (
          <Pressable
            onPress={() => onSelect(today)}
            accessibilityRole="button"
            className="items-center justify-center rounded-xl border border-line-strong bg-white px-3"
            style={{ minHeight: TOUCH.rowMin }}
          >
            <AppText className="font-sans-bold text-[14px]">Bugün</AppText>
          </Pressable>
        )}
      </View>
      <FlatList
        ref={list}
        testID="week-strip"
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        data={WEEK_INDEXES}
        keyExtractor={String}
        renderItem={renderItem}
        getItemLayout={getItemLayout}
        initialScrollIndex={target}
        initialNumToRender={1}
        windowSize={5}
        maxToRenderPerBatch={3}
        onMomentumScrollEnd={settle}
      />
    </View>
  );
}
