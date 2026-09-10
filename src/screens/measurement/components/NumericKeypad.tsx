import { useState } from 'react';
import { type LayoutChangeEvent, Modal, Pressable, useWindowDimensions, View } from 'react-native';

import { AppText } from '../../../components/ui/AppText';
import {
  evaluateKeypadInput,
  evaluateKeypadInputInUnit,
  type KeypadInput,
  type LengthUnit,
} from '../../../domain/measurement';
import type { Measurement } from '../../../domain/types';
import { clampWidth, LAYOUT, TOUCH } from '../../../theme/layout';
import { computeKeypadPosition, type Rect } from './keypadPosition';

interface NumericKeypadProps {
  /** Alan etiketi — örn. "Parça 1". */
  fieldLabel: string;
  /** Alanın DÜZENLEME ÖNCESİ değeri — açılışta girişe ön-doldurulur (`⌫` ile düzeltilebilsin diye). */
  currentValue: Measurement;
  /** Düzenlenen alanın `measureInWindow` ile ölçülen ekran dikdörtgeni. */
  fieldRect: Rect;
  /** `Tamam` veya `Sil` ile çağrılır — hesaplanan/`null` değeri store'a yazmak çağıranın işi. */
  onSubmit: (value: Measurement) => void;
  /** Arka perdeye dokununca — değişiklik yapmadan kapat. */
  onClose: () => void;
}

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

/** Ekran kenarından bırakılan pay (dp) — contract bunun tam değerini vermiyor, DEV kararı. */
const EDGE_MARGIN = 16;

/** Sayıyı giriş kutusuna geri yazarken kullanılan biçim — virgül ondalık (Türkçe), `parseNum`in kabul ettiği ters işlem. */
function formatForInput(value: Measurement): string {
  return value === null ? '' : String(value).replace('.', ',');
}

/**
 * Sayısal tuş takımı (F0-7, contract §7f). Tasarımdan birebir çıkarıldı
 * (`Perde Olcu Ekrani.dc.html` satır 440-470, 749-768) — ancak tasarımın
 * kendi `Tamam` hesaplama kodu (`Number(st.a) + Number(st.b)`) KOPYALANMADI;
 * bu, isterler §7.4'ün tam olarak uyardığı hata (`Number("5,60")` = `NaN`).
 * Burada `evaluateKeypadInput`/`evaluateKeypadInputInUnit` kullanılıyor.
 *
 * Konum tasarımın sabit `br`/`tl`/`left` değerleriyle DEĞİL, düzenlenen
 * alanın ölçülen ekran dikdörtgeninden hesaplanıyor (`computeKeypadPosition`,
 * saf fonksiyon, ayrı testli). Kutunun kendi boyutu (özellikle yüksekliği,
 * içerik satırlarına bağlı) `onLayout`'tan ölçülüp konum ONDAN SONRA
 * hesaplanıyor; ölçülene kadar kutu görünmez (`opacity: 0`) — yanlış
 * konumda bir kare gösterip sonra sıçramasın diye.
 *
 * cm/mt: tuş takımı **cm** ile açılır. `mt` seçiliyken sıra önemli — önce
 * `evaluateKeypadInput` ile hesaplanır, SONRA ×100 yapılır
 * (`evaluateKeypadInputInUnit`). Birim değişimi zaten yazılmış rakamları
 * GERİYE DÖNÜK çevirmez, yalnız `Tamam`daki son dönüşümü etkiler.
 */
export function NumericKeypad({ fieldLabel, currentValue, fieldRect, onSubmit, onClose }: NumericKeypadProps) {
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  const [a, setA] = useState(() => formatForInput(currentValue));
  const [op, setOp] = useState<KeypadInput['op']>(null);
  const [b, setB] = useState('');
  const [unit, setUnit] = useState<LengthUnit>('cm');
  const [boxSize, setBoxSize] = useState<{ width: number; height: number } | null>(null);

  const boxWidth = clampWidth(screenWidth, LAYOUT.keypadBox);

  function handleBoxLayout(event: LayoutChangeEvent) {
    const { width, height } = event.nativeEvent.layout;
    setBoxSize({ width, height });
  }

  function pressKey(label: string) {
    if (label === 'Sil') {
      // F0-6: alanı BOŞALTIR (null), sıfırlamaz. Giriş durumu tamamen sıfırlanır.
      onSubmit(null);
      setA('');
      setOp(null);
      setB('');
      return;
    }
    if (label === '⌫') {
      if (op !== null) setB((prev) => prev.slice(0, -1));
      else setA((prev) => prev.slice(0, -1));
      return;
    }
    if (label === '+') {
      if (op === null) {
        setOp('+');
        setB('');
      }
      // zaten açıksa bir şey yapmaz
      return;
    }
    if (label === 'Tamam') {
      const value = evaluateKeypadInputInUnit({ a, op, b }, unit);
      onSubmit(value);
      onClose();
      return;
    }
    // rakam veya virgül
    if (op !== null) setB((prev) => prev + label);
    else setA((prev) => prev + label);
  }

  const empty = a === '' && op === null;
  const liveSum = op !== null && b !== '' ? evaluateKeypadInput({ a, op, b }) : null;
  const display = empty ? '?' : op !== null ? `${a} + ${b}${liveSum !== null ? ` = ${liveSum}` : ''}` : a;
  const hint = empty
    ? 'Boş bırakılan ölçüler soru işareti olarak işaretlenir, sonra doldurabilirsin.'
    : op !== null
      ? 'Toplama işlemi · Tamam deyince sonuç yazılır.'
      : 'Ölçü santimetre olarak kaydedilir.';

  const position = boxSize
    ? computeKeypadPosition(
        fieldRect,
        { width: screenWidth, height: screenHeight },
        boxSize,
        EDGE_MARGIN
      )
    : null;

  return (
    <Modal transparent visible animationType="fade" onRequestClose={onClose}>
      <View style={{ flex: 1 }}>
        {/* Arka perde — dokununca kapanır (contract §7f). */}
        <Pressable onPress={onClose} className="absolute inset-0 bg-overlay/28" />

        {/* Kutu — arka perdenin kardeşi (üstünde), boş alanına dokunmak
            perdeye düşmesin diye no-op Pressable ile sarıldı. */}
        <Pressable
          onPress={() => {}}
          onLayout={handleBoxLayout}
          className="absolute overflow-hidden rounded-[18px] bg-white"
          style={{
            width: boxWidth,
            left: position?.x ?? 0,
            top: position?.y ?? 0,
            opacity: position ? 1 : 0,
            // RN'in shadow* stilleri className üzerinden token okuyamaz —
            // tailwind.config.js'teki `overlay` (#0E201F) token'ının birebir
            // kopyası, contract §7f'nin `rgba(14,32,31,.35)` gölgesi.
            shadowColor: '#0E201F',
            shadowOffset: { width: 0, height: 24 },
            shadowOpacity: 0.35,
            shadowRadius: 60,
            elevation: 24,
          }}
        >
          <View className="flex-row items-start justify-between gap-3 border-b border-line-softer pb-3 pl-5 pr-5 pt-4">
            <View className="shrink gap-0.5">
              <AppText variant="label" className="text-[13px] tracking-[0.08em] text-text-label">
                {fieldLabel}
              </AppText>
              <AppText
                variant="measurement"
                className={
                  empty
                    ? `font-num-bold text-eksik-text ${op !== null ? 'text-[34px]' : 'text-[44px]'}`
                    : `font-num-bold text-text ${op !== null ? 'text-[34px]' : 'text-[44px]'}`
                }
              >
                {display}
              </AppText>
              <AppText
                variant="subtitle"
                className={
                  empty
                    ? 'max-w-[300px] text-[12.5px] leading-[1.3] text-eksik-hint'
                    : 'max-w-[300px] text-[12.5px] leading-[1.3] text-text-label'
                }
              >
                {hint}
              </AppText>
            </View>

            <View className="flex-row gap-2">
              <Pressable
                onPress={() => setUnit('cm')}
                className={
                  unit === 'cm'
                    ? 'rounded-full border border-primary bg-primary px-3 py-1.5'
                    : 'rounded-full border border-line bg-white px-3 py-1.5'
                }
              >
                <AppText variant="body" className={unit === 'cm' ? 'font-sans-semibold text-white' : 'font-sans-semibold text-text-secondary'}>
                  cm
                </AppText>
              </Pressable>
              <Pressable
                onPress={() => setUnit('m')}
                className={
                  unit === 'm'
                    ? 'rounded-full border border-primary bg-primary px-3 py-1.5'
                    : 'rounded-full border border-line bg-white px-3 py-1.5'
                }
              >
                <AppText variant="body" className={unit === 'm' ? 'font-sans-semibold text-white' : 'font-sans-semibold text-text-secondary'}>
                  mt
                </AppText>
              </Pressable>
            </View>
          </View>

          <View className="gap-2.5 px-4 pb-4 pt-3.5">
            {KEY_ROWS.map((row, rowIndex) => (
              <View key={rowIndex} className="flex-row gap-2.5">
                {row.map((key) => (
                  <Pressable
                    key={key.label}
                    onPress={() => pressKey(key.label)}
                    className={
                      key.kind === 'ok'
                        ? 'flex-1 items-center justify-center rounded-xl bg-primary'
                        : key.kind === 'alt'
                          ? 'flex-1 items-center justify-center rounded-xl border border-line bg-key-alt-bg'
                          : 'flex-1 items-center justify-center rounded-xl border-[1.5px] border-line bg-white'
                    }
                    style={{ height: TOUCH.keypadKey }}
                  >
                    <AppText
                      variant="body"
                      className={
                        key.kind === 'ok'
                          ? 'font-sans-bold text-[20px] text-white'
                          : key.kind === 'alt'
                            ? 'font-sans-bold text-[19px] text-text-secondary'
                            : 'font-num-semibold text-[33px] text-text'
                      }
                    >
                      {key.label}
                    </AppText>
                  </Pressable>
                ))}
              </View>
            ))}
          </View>
        </Pressable>
      </View>
    </Modal>
  );
}
