import { useEffect, useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import { type PinCheck, PIN_LENGTH } from '../../store/reportPinStore';
import { TOUCH } from '../../theme/layout';
import { AppText } from '../ui/AppText';
import { MaterialIcons } from '../ui/Icon';

export const PIN_WRONG_TEXT = 'PIN yanlış. Tekrar deneyin.';
export const PIN_WAIT_TEXT = 'Çok fazla yanlış deneme. 30 saniye sonra tekrar deneyin.';

/** Doğrulama sonucu → hata metni; doğruysa `null`. */
export function pinCheckText(result: PinCheck): string | null {
  if (result === 'ok') return null;
  return result === 'wait' ? PIN_WAIT_TEXT : PIN_WRONG_TEXT;
}

const ROWS = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['', '0', '⌫'],
] as const;
const KEY_WIDTH = TOUCH.keypadKey * 1.25;
const DOT = 18;

interface PinPadProps {
  title: string;
  /** Son hane girilince; dönen metin hata olarak gösterilir, hane kutusu boşalır. */
  onComplete: (pin: string) => Promise<string | null>;
}

/** 4 haneli PIN tuş takımı (Teslim Revize BO). Klavye açılmaz, rakamlar ekranda görünmez. */
export function PinPad({ title, onComplete }: PinPadProps) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState<string | null>(null);
  // Hızlı dokunuşta iki basış aynı render'a düşebilir: güncel değer ref'ten okunur.
  const current = useRef('');
  const busy = useRef(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  function update(next: string) {
    current.current = next;
    setPin(next);
  }

  async function press(key: string) {
    if (busy.current) return;
    if (key === '⌫') {
      update(current.current.slice(0, -1));
      return;
    }
    const next = current.current + key;
    setError(null);
    update(next);
    if (next.length < PIN_LENGTH) return;
    busy.current = true;
    let message: string | null;
    try {
      message = await onComplete(next);
    } catch (failure) {
      console.warn('PIN işlemi başarısız', failure);
      message = 'İşlem yapılamadı. Tekrar deneyin.';
    }
    busy.current = false;
    if (!mounted.current) return;
    update('');
    setError(message);
  }

  return (
    <View className="items-center gap-5">
      <AppText variant="title" className="text-center">
        {title}
      </AppText>
      <View className="flex-row gap-4" accessibilityLabel={`${pin.length} hane girildi`}>
        {Array.from({ length: PIN_LENGTH }, (_, index) => (
          <View
            key={index}
            className={`rounded-full border-2 ${index < pin.length ? 'border-primary bg-primary' : 'border-line-strong bg-white'}`}
            style={{ width: DOT, height: DOT }}
          />
        ))}
      </View>
      {/* Yer hep ayrılı: hata çıkınca tuşlar kaymaz. */}
      <AppText variant="body" className="text-center font-sans-semibold text-[15px] text-danger-fg" accessibilityRole="alert" style={{ minHeight: 22 }}>
        {error ?? ' '}
      </AppText>
      <View className="gap-2.5">
        {ROWS.map((row, rowIndex) => (
          <View key={rowIndex} className="flex-row gap-2.5">
            {row.map((key, index) =>
              key === '' ? (
                <View key={index} style={{ width: KEY_WIDTH, height: TOUCH.keypadKey }} />
              ) : (
                <Pressable
                  key={index}
                  onPress={() => void press(key)}
                  accessibilityRole="button"
                  accessibilityLabel={key === '⌫' ? 'Son haneyi sil' : key}
                  className={`items-center justify-center rounded-xl border-[1.5px] border-line ${key === '⌫' ? 'bg-key-alt-bg' : 'bg-white'}`}
                  style={{ width: KEY_WIDTH, height: TOUCH.keypadKey }}
                >
                  {key === '⌫' ? (
                    <MaterialIcons name="backspace" size={24} className="text-text-secondary" />
                  ) : (
                    <AppText variant="body" className="font-num-semibold text-[33px] text-text">
                      {key}
                    </AppText>
                  )}
                </Pressable>
              ),
            )}
          </View>
        ))}
      </View>
    </View>
  );
}
