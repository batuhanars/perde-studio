import type { Ref } from 'react';
import { Keyboard, Pressable, type View } from 'react-native';

import { formatMeasurement } from '@shared/domain/measurement';
import { AppText } from '../../../components/ui/AppText';
import { TOUCH } from '../../../theme/layout';

interface MeasureFieldProps {
  label: string;
  value: number | null;
  /** Tuş takımı bu alanda açıksa yazılan metin; değilse `null`. */
  editing: string | null;
  /** Açık alanda henüz tuşa basılmadı: ilk tuş değerin yerine yazar. */
  fresh: boolean;
  wall?: boolean;
  disabled: boolean;
  onPress: () => void;
  /** Açık alanın görünümü: ekran onu tuş takımının üstüne kaydırır. */
  activeRef: Ref<View>;
}

/** Tek ölçü alanı: solda adı, sağda değeri. Boş ölçü "?". */
export function MeasureField({ label, value, editing, fresh, wall = false, disabled, onPress, activeRef }: MeasureFieldProps) {
  const active = editing !== null;
  const missing = !active && value === null;
  return (
    <Pressable
      ref={active ? activeRef : undefined}
      onPress={() => {
        Keyboard.dismiss(); // açık not alanı odağı bıraksın
        onPress();
      }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${formatMeasurement(value)}`}
      accessibilityState={{ selected: active }}
      className={`flex-1 flex-row items-center justify-between gap-2 rounded-xl border-[1.5px] px-3 ${
        active ? 'border-primary bg-primary-light' : wall ? 'border-line bg-surface-alt' : 'border-line bg-white'
      }`}
      style={{ minHeight: TOUCH.buttonMin }}
    >
      <AppText numberOfLines={1} className="shrink font-sans-semibold text-[15px] text-text-secondary">
        {label}
      </AppText>
      <AppText
        className={`font-num-bold text-[24px] ${missing ? 'text-eksik-text' : 'text-text'} ${active && fresh && editing !== '' ? 'bg-primary-border' : ''}`}
      >
        {active ? (fresh ? editing : `${editing}|`) || '|' : formatMeasurement(value)}
      </AppText>
    </Pressable>
  );
}
