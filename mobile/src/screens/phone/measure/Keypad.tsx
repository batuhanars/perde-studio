import { Pressable, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { AppText } from '../../../components/ui/AppText';
import { phoneKeyHeight, TOUCH, withBottomInset } from '../../../theme/layout';
import { PhoneButton } from '../PhoneButton';
import { fieldTitle } from './measureFields';
import type { useQuickMeasure } from './useQuickMeasure';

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

interface KeypadProps {
  quick: ReturnType<typeof useQuickMeasure>;
  onNote: (windowId: string) => void;
  onCopy: (windowId: string) => void;
}

/** Altta sabit tuş takımı. Ölçüsü biten pencerede Not · Aynısından · + Pencere. */
export function Keypad({ quick, onNote, onCopy }: KeypadProps) {
  const { height } = useWindowDimensions();
  const { bottom } = useSafeAreaInsets();
  const { active, activeWindow: win, room } = quick;
  if (active === null || win === null || room === null) return null;

  const { field } = active;
  const keyHeight = phoneKeyHeight(height);
  const segment = field.kind === 'width' ? win.widthSegments.find((candidate) => candidate.id === field.segmentId) : undefined;
  const last =
    segment?.kind === 'wall' && win.widthSegments.length > 1
      ? { label: 'Duvar yok', tone: 'alt' as const, onPress: quick.dropActiveWall }
      : field.kind === 'height' && field.side === 'right' && win.leftHeight !== null
        ? { label: 'Solla aynı', tone: 'alt' as const, onPress: quick.sameAsLeft }
        : { label: '00', tone: 'num' as const, onPress: () => quick.press('00') };

  return (
    <View className="gap-1.5 border-t border-line bg-surface px-2 pt-1" style={{ paddingBottom: withBottomInset(8, bottom) }}>
      <View className="flex-row items-center gap-2 px-1" style={{ minHeight: TOUCH.rowMin }}>
        <AppText numberOfLines={1} className="flex-1 font-sans-semibold text-[15px] text-text-secondary">
          {fieldTitle(room.name, room.windows.indexOf(win) + 1, win, field)}
        </AppText>
        <Pressable
          onPress={quick.close}
          accessibilityRole="button"
          className="justify-center px-2"
          style={{ minHeight: TOUCH.rowMin }}
        >
          <AppText className="font-sans-bold text-[15px] text-primary">Kapat</AppText>
        </Pressable>
      </View>

      {field.kind === 'done' ? (
        <View className="flex-row gap-2">
          <PhoneButton label="Not" tone="outline" onPress={() => onNote(win.id)} />
          <PhoneButton label="Aynısından" tone="outline" grow onPress={() => onCopy(win.id)} />
          <PhoneButton label="+ Pencere" grow onPress={quick.addWindow} />
        </View>
      ) : (
        <View className="flex-row" style={{ gap: KEY_GAP }}>
          <View style={{ flex: 3, gap: KEY_GAP }}>
            {DIGIT_ROWS.map((row) => (
              <View key={row[0]} className="flex-row" style={{ gap: KEY_GAP }}>
                {row.map((digit) => (
                  <View key={digit} className="flex-1">
                    <Key label={digit} height={keyHeight} onPress={() => quick.press(digit)} />
                  </View>
                ))}
              </View>
            ))}
            <View className="flex-row" style={{ gap: KEY_GAP }}>
              <View className="flex-1">
                <Key label="," height={keyHeight} onPress={() => quick.press(',')} />
              </View>
              <View className="flex-1">
                <Key label="0" height={keyHeight} onPress={() => quick.press('0')} />
              </View>
              <View className="flex-1">
                <Key label={last.label} tone={last.tone} height={keyHeight} onPress={last.onPress} />
              </View>
            </View>
          </View>
          <View style={{ flex: 1, gap: KEY_GAP }}>
            <Key label="Sil" tone="alt" height={keyHeight} onPress={() => quick.press('back')} />
            <Key label="Boş geç" tone="alt" height={keyHeight} onPress={quick.skip} />
            <Key label="Sonraki" tone="ok" height={keyHeight * 2 + KEY_GAP} onPress={quick.next} />
          </View>
        </View>
      )}
    </View>
  );
}
