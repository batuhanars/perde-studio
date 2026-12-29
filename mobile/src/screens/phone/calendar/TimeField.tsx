import { DateTimePickerAndroid, type DateTimePickerEvent } from '@react-native-community/datetimepicker';
import { Pressable, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import { MaterialIcons } from '../../../components/ui/Icon';
import { TOUCH } from '../../../theme/layout';

const two = (value: number) => String(value).padStart(2, '0');
/** Saat girilmemişken seçicinin açıldığı saat. */
const DEFAULT_TIME = '09:00';

/** İsteğe bağlı `HH:MM`: sistemin saat penceresi (telefon düzeni yalnız Android). */
export function TimeField({ label, value, onChange }: { label: string; value: string | null; onChange: (time: string | null) => void }) {
  function open() {
    const [hours, minutes] = (value ?? DEFAULT_TIME).split(':').map((part) => parseInt(part, 10));
    const start = new Date();
    start.setHours(hours, minutes, 0, 0);
    DateTimePickerAndroid.open({
      value: start,
      mode: 'time',
      is24Hour: true,
      onChange: (event: DateTimePickerEvent, date?: Date) => {
        if (event.type === 'set' && date !== undefined) onChange(`${two(date.getHours())}:${two(date.getMinutes())}`);
      },
    });
  }

  return (
    <View className="gap-1.5">
      <AppText variant="label">{label}</AppText>
      <View className="flex-row items-center rounded-xl border-[1.5px] border-line-strong bg-white" style={{ minHeight: TOUCH.fieldHeight }}>
        <Pressable onPress={open} accessibilityRole="button" accessibilityLabel={label} className="flex-1 justify-center self-stretch px-4">
          <AppText variant="measurement" className="font-num-bold text-[18px]">
            {value ?? '—'}
          </AppText>
        </Pressable>
        {value !== null && (
          <Pressable
            onPress={() => onChange(null)}
            accessibilityRole="button"
            accessibilityLabel="Saati temizle"
            className="items-center justify-center"
            style={{ width: TOUCH.rowMin, height: TOUCH.rowMin }}
          >
            <MaterialIcons name="close" size={18} className="text-text-muted" />
          </Pressable>
        )}
      </View>
    </View>
  );
}
