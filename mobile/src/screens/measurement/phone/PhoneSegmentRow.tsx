import { Pressable, View } from 'react-native';

import { formatMeasurement, totalWidth } from '@shared/domain/measurement';
import type { SegmentKind, Window } from '@shared/domain/types';

import { AppText } from '../../../components/ui/AppText';
import { TOUCH } from '../../../theme/layout';

/** Parça satırı: "+ Duvar", "+ Cam", sağda pencerenin toplam eni (eksik parça varsa `?`). */
export function PhoneSegmentRow({ win, onAdd }: { win: Window; onAdd: (kind: SegmentKind) => void }) {
  const total = totalWidth(win.widthSegments);
  return (
    <View className="flex-row items-center gap-2 border-t border-line px-2.5 py-1">
      <Add label="+ Duvar" onPress={() => onAdd('wall')} />
      <Add label="+ Cam" onPress={() => onAdd('glass')} />
      <AppText
        variant="measurement"
        numberOfLines={1}
        className={`ml-auto shrink font-num-semibold text-[16px] ${total === null ? 'text-eksik-text' : 'text-text-secondary'}`}
      >
        {total === null ? 'Toplam en ?' : `Toplam en ${formatMeasurement(total)} cm`}
      </AppText>
    </View>
  );
}

function Add({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className="items-center justify-center rounded-lg border-[1.5px] border-dashed border-add-border bg-add-bg px-3"
      style={{ height: TOUCH.rowMin }}
    >
      <AppText className="font-sans-semibold text-[15px] text-primary">{label}</AppText>
    </Pressable>
  );
}
