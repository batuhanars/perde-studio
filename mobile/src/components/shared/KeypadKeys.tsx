import { Pressable, View } from 'react-native';

import { AppText } from '../ui/AppText';

type KeyKind = 'num' | 'alt' | 'ok';

const KEY_ROWS: ReadonlyArray<ReadonlyArray<{ label: string; kind: KeyKind }>> = [
  [
    { label: '1', kind: 'num' },
    { label: '2', kind: 'num' },
    { label: '3', kind: 'num' },
    { label: 'Sil', kind: 'alt' },
  ],
  [
    { label: '4', kind: 'num' },
    { label: '5', kind: 'num' },
    { label: '6', kind: 'num' },
    { label: '⌫', kind: 'alt' },
  ],
  [
    { label: '7', kind: 'num' },
    { label: '8', kind: 'num' },
    { label: '9', kind: 'num' },
    { label: '+', kind: 'alt' },
  ],
  [
    { label: ',', kind: 'num' },
    { label: '0', kind: 'num' },
    { label: '00', kind: 'num' },
    { label: 'Tamam', kind: 'ok' },
  ],
];

const TEXT_CLASSES = {
  regular: {
    ok: 'font-sans-bold text-[20px] text-white',
    alt: 'font-sans-bold text-[19px] text-text-secondary',
    num: 'font-num-semibold text-[33px] text-text',
  },
  compact: {
    ok: 'font-sans-bold text-[18px] text-white',
    alt: 'font-sans-bold text-[17px] text-text-secondary',
    num: 'font-num-semibold text-[25px] text-text',
  },
} as const;

interface KeypadKeysProps {
  onPress: (label: string) => void;
  keyHeight: number;
  /** Telefonun sabit paneli: daha sık aralık, küçük yazı. */
  compact?: boolean;
}

/** Tuş ızgarası; tabletin açılır kutusu ve telefonun paneli aynı tuşları gösterir. */
export function KeypadKeys({ onPress, keyHeight, compact = false }: KeypadKeysProps) {
  const text = TEXT_CLASSES[compact ? 'compact' : 'regular'];
  return (
    <>
      {KEY_ROWS.map((row, rowIndex) => (
        <View key={rowIndex} className={compact ? 'flex-row gap-1.5' : 'flex-row gap-2.5'}>
          {row.map((key) => (
            <Pressable
              key={key.label}
              onPress={() => onPress(key.label)}
              className={
                key.kind === 'ok'
                  ? 'flex-1 items-center justify-center rounded-xl bg-primary'
                  : key.kind === 'alt'
                    ? 'flex-1 items-center justify-center rounded-xl border border-line bg-key-alt-bg'
                    : 'flex-1 items-center justify-center rounded-xl border-[1.5px] border-line bg-white'
              }
              style={{ height: keyHeight }}
            >
              <AppText variant="body" className={text[key.kind]}>
                {key.label}
              </AppText>
            </Pressable>
          ))}
        </View>
      ))}
    </>
  );
}
