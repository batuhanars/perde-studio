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
  /** Kayıtlı değerin metni (miktar, fiyat); boş metin "girilmedi". Verilmezse `value` ölçü olarak yazılır. */
  display?: string;
  /** Ad üstte, sayı altta (ürün sayfası). */
  stacked?: boolean;
  /** Değer başka yerden geliyor (pencere, öneri), elle yazılmadı. */
  derived?: boolean;
  /** Boşken uyarı rengi yok (isteğe bağlı alan). */
  optional?: boolean;
  /** Açık alanın görünümü: ekran onu tuş takımının üstüne kaydırır. */
  activeRef: Ref<View>;
}

/** Tek sayı alanı: dokununca alttaki tuş takımı açılır. Boş ölçü "?". */
export function MeasureField({
  label,
  value,
  editing,
  fresh,
  wall = false,
  disabled,
  onPress,
  display,
  stacked = false,
  derived = false,
  optional = false,
  activeRef,
}: MeasureFieldProps) {
  const active = editing !== null;
  const missing = !active && value === null && !optional;
  const shown = display === undefined ? formatMeasurement(value) : display || '?';
  const tone = missing ? 'text-eksik-text' : derived && !active ? 'text-text-muted' : 'text-text';
  return (
    <Pressable
      ref={active ? activeRef : undefined}
      onPress={() => {
        Keyboard.dismiss(); // açık not alanı odağı bıraksın
        onPress();
      }}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${shown}`}
      accessibilityState={{ selected: active }}
      className={`flex-1 rounded-xl border-[1.5px] px-3 ${stacked ? 'justify-center py-1.5' : 'flex-row items-center justify-between gap-2'} ${
        active ? 'border-primary bg-primary-light' : wall ? 'border-line bg-surface-alt' : 'border-line bg-white'
      }`}
      style={{ minHeight: TOUCH.buttonMin }}
    >
      <AppText numberOfLines={1} className="shrink font-sans-semibold text-[15px] text-text-secondary">
        {label}
      </AppText>
      <AppText
        numberOfLines={1}
        adjustsFontSizeToFit
        className={`font-num-bold text-[24px] ${tone} ${stacked ? 'self-start' : ''} ${active && fresh && editing !== '' ? 'bg-primary-border' : ''}`}
      >
        {active ? (fresh ? editing : `${editing}|`) || '|' : shown}
      </AppText>
    </Pressable>
  );
}
