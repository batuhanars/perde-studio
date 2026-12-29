import type { ReactNode } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '../../../components/ui/AppText';
import { phoneKeyHeight, TOUCH, withBottomInset } from '../../../theme/layout';

const DIGIT_ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
] as const;
const KEY_GAP = 6;

type KeyTone = 'num' | 'alt' | 'ok';

const KEY_CLASS: Record<KeyTone, { box: string; text: string }> = {
  num: { box: 'border-[1.5px] border-line bg-white', text: 'font-num-semibold text-[25px] text-text' },
  alt: { box: 'border border-line bg-key-alt-bg', text: 'font-sans-bold text-[15px] text-text-secondary' },
  ok: { box: 'bg-primary', text: 'font-sans-bold text-[16px] text-white' },
};

function Key({ label, tone = 'num', height, onPress }: { label: string; tone?: KeyTone; height: number; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      className={`items-center justify-center rounded-xl px-1 ${KEY_CLASS[tone].box}`}
      style={{ height }}
    >
      <AppText numberOfLines={1} adjustsFontSizeToFit className={KEY_CLASS[tone].text}>
        {label}
      </AppText>
    </Pressable>
  );
}

export interface KeypadLastKey {
  label: string;
  tone: 'num' | 'alt';
  onPress: () => void;
}

interface KeypadPanelProps {
  title: string;
  onClose: () => void;
  onKey: (key: string) => void;
  onSkip: () => void;
  onNext: () => void;
  /** Sağ alt tuş; verilmezse "00". */
  lastKey?: KeypadLastKey;
  /** Verilirse tuşların yerine bu çizilir. */
  children?: ReactNode;
}

/** Altta sabit tuş takımı (ölçü ekranı ve ürün sayfası). */
export function KeypadPanel({ title, onClose, onKey, onSkip, onNext, lastKey, children }: KeypadPanelProps) {
  const { height } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const keyHeight = phoneKeyHeight(height);
  const last: KeypadLastKey = lastKey ?? { label: '00', tone: 'num', onPress: () => onKey('00') };

  return (
    <View className="gap-1.5 border-t border-line bg-surface px-2 pt-1" style={{ paddingBottom: withBottomInset(8, bottom) }}>
      <View className="flex-row items-center gap-2 px-1" style={{ minHeight: TOUCH.rowMin }}>
        <AppText numberOfLines={1} className="flex-1 font-sans-semibold text-[15px] text-text-secondary">
          {title}
        </AppText>
        <Pressable onPress={onClose} accessibilityRole="button" className="justify-center px-2" style={{ minHeight: TOUCH.rowMin }}>
          <AppText className="font-sans-bold text-[15px] text-primary">Kapat</AppText>
        </Pressable>
      </View>

      {children ?? (
        <View className="flex-row" style={{ gap: KEY_GAP }}>
          <View style={{ flex: 3, gap: KEY_GAP }}>
            {DIGIT_ROWS.map((row) => (
              <View key={row[0]} className="flex-row" style={{ gap: KEY_GAP }}>
                {row.map((digit) => (
                  <View key={digit} className="flex-1">
                    <Key label={digit} height={keyHeight} onPress={() => onKey(digit)} />
                  </View>
                ))}
              </View>
            ))}
            <View className="flex-row" style={{ gap: KEY_GAP }}>
              <View className="flex-1">
                <Key label="," height={keyHeight} onPress={() => onKey(',')} />
              </View>
              <View className="flex-1">
                <Key label="0" height={keyHeight} onPress={() => onKey('0')} />
              </View>
              <View className="flex-1">
                <Key label={last.label} tone={last.tone} height={keyHeight} onPress={last.onPress} />
              </View>
            </View>
          </View>
          <View style={{ flex: 1, gap: KEY_GAP }}>
            <Key label="Sil" tone="alt" height={keyHeight} onPress={() => onKey('back')} />
            <Key label="Boş geç" tone="alt" height={keyHeight} onPress={onSkip} />
            <Key label="Sonraki" tone="ok" height={keyHeight * 2 + KEY_GAP} onPress={onNext} />
          </View>
        </View>
      )}
    </View>
  );
}
