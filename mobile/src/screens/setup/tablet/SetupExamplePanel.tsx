import { useState } from 'react';
import { type LayoutChangeEvent, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatMeasurement } from '@shared/domain/measurement';
import { AppText } from '../../../components/ui/AppText';
import { KEYBOARD_GROWTH_ALLOWANCE, SETUP_BARS_MIN_HEIGHT, SETUP_PICTURE_MIN_HEIGHT, withBottomInset } from '../../../theme/layout';
import { EXAMPLE_HEIGHT_CM, EXAMPLE_WIDTH_CM, type ExampleBill } from '@shared/domain/setupExample';
import { CurtainPicture, FabricBars } from '../SetupPictures';

/** Tabletin hesap satırları: ölçü satırları tablet yazımıyla, gerisi ortak hesaptan. */
function tabletRows({ mechanical, pleat, rows }: ExampleBill): ExampleBill['rows'] {
  const [first, ...rest] = rows;
  if (mechanical) return [{ label: `${EXAMPLE_WIDTH_CM} × ${EXAMPLE_HEIGHT_CM} cm`, value: first.value }, ...rest];
  const pleatRow =
    pleat === null
      ? { label: 'Pile', value: '?' }
      : {
          label: pleat.name === '' ? 'Pile' : `Pile (${pleat.name})`,
          value: `${EXAMPLE_WIDTH_CM} × ${formatMeasurement(pleat.ratio)} = ${formatMeasurement(EXAMPLE_WIDTH_CM * pleat.ratio)} cm`,
        };
  return [pleatRow, ...rest];
}

function Line({ label, value, dense, total = false }: { label: string; value: string; dense: boolean; total?: boolean }) {
  return (
    <>
      <View className={`flex-row items-center justify-between gap-3 ${dense ? 'py-1' : 'py-2'}`}>
        <AppText numberOfLines={1} className={`flex-1 text-white ${total ? 'font-sans-bold text-[18px]' : 'text-[15px]'}`}>
          {label}
        </AppText>
        <AppText className={`font-num-bold ${total ? (dense ? 'text-[26px]' : 'text-[34px]') : 'text-[18px]'} ${value === '?' ? 'text-eksik-border' : 'text-white'}`}>
          {value}
        </AppText>
      </View>
      {!total && <View className="h-px bg-white opacity-20" />}
    </>
  );
}

/** Kurulumun sol paneli: pencere resmi, çubuklar ve yazdıkça dolan hesap. */
export function SetupExamplePanel({ bill, width, keyboardOpen }: { bill: ExampleBill; width: number; keyboardOpen: boolean }) {
  const { bottom } = useSafeAreaInsets();
  const [height, setHeight] = useState<number | null>(null);
  const picture = height === null || height >= SETUP_PICTURE_MIN_HEIGHT;
  const bars = height === null || height >= SETUP_BARS_MIN_HEIGHT;
  const dense = !bars;
  const ratio = bill.pleat?.ratio ?? null;
  return (
    <View
      className="justify-end gap-3 bg-primary px-5"
      style={{ width, paddingTop: dense ? 8 : 24, paddingBottom: keyboardOpen ? KEYBOARD_GROWTH_ALLOWANCE : withBottomInset(dense ? 4 : 20, bottom) }}
      onLayout={(event: LayoutChangeEvent) => setHeight(event.nativeEvent.layout.height)}
    >
      {picture && (
        <View className="flex-1">
          <CurtainPicture ratio={ratio} fill />
        </View>
      )}
      {bars && !bill.mechanical && <FabricBars ratio={ratio} allowanceCm={bill.allowanceCm} onDark />}
      <View className="px-4">
        {tabletRows(bill).map((row) => (
          <Line key={row.label} label={row.label} value={row.value} dense={dense} />
        ))}
        <Line label="Tutar" value={bill.total} dense={dense} total />
      </View>
    </View>
  );
}
