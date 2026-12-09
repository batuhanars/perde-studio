import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import type { Rect } from '../../components/shared/keypadPosition';
import { NumericKeypad } from '../../components/shared/NumericKeypad';
import { AppText } from '../../components/ui/AppText';
import { formatMeasurement } from '@shared/domain/measurement';
import { useCatalogStore } from '../../store/catalogStore';
import { TOUCH } from '../../theme/layout';

type RuleKey = 'minPlise' | 'minMechanical' | 'roundStep';

interface RuleFieldProps {
  label: string;
  unitSuffix: string;
  value: number | null;
  onOpen: (rect: Rect) => void;
  /** En az bu kadar ondalık gösterilir (yuvarlama adımı: 0,1 → "0,10"); fazlası kırpılmaz. */
  minDecimals?: number;
}

/** Değeri virgüllü yazar, en az `minDecimals` ondalıkla; daha uzun ondalık olduğu gibi kalır. */
function formatRuleValue(value: number, minDecimals: number): string {
  const text = formatMeasurement(value);
  const [whole, fraction = ''] = text.split(',');
  if (fraction.length >= minDecimals) return text;
  return `${whole},${fraction.padEnd(minDecimals, '0')}`;
}

/** Tek kural alanı: boşken "—" (kural yok), doluyken değer ve birim. Dokununca tuş takımı açılır. */
export function RuleField({ label, unitSuffix, value, onOpen, minDecimals = 0 }: RuleFieldProps) {
  const fieldRef = useRef<View>(null);
  return (
    <View className="gap-1.5">
      <AppText variant="subtitle" className="font-sans-semibold text-[14.5px] text-text-muted">
        {label}
      </AppText>
      <Pressable
        ref={fieldRef}
        onPress={() => fieldRef.current?.measureInWindow((x, y, width, height) => onOpen({ x, y, width, height }))}
        accessibilityLabel={label}
        className="flex-row items-center justify-between rounded-xl border-[1.5px] border-line-strong bg-surface-raised px-4"
        style={{ height: TOUCH.fieldHeight }}
      >
        <AppText variant="measurement" className="font-num-semibold text-[22px]">
          {value === null ? '—' : formatRuleValue(value, minDecimals)}
        </AppText>
        <AppText variant="body" className="font-sans-semibold text-[15px] text-text-muted">
          {unitSuffix}
        </AppText>
      </Pressable>
    </View>
  );
}

/**
 * "Miktar Kuralları" kartı (Teslim Revize V1): perdecinin ayarı, hazır değer yok. Plise ve diğer mekanikler için
 * en az m², metre ve m² önerisi için yuvarlama adımı. Boş = kural yok ("Sil" alanı boşaltır, sıfırlamaz).
 * Sıfır ve negatif değer kabul edilmez, alan olduğu gibi kalır. Kurallar yalnız ÖNERİYİ etkiler; elle miktar
 * aynen çalışır ve ayar değişince mevcut satırların miktarı değişmez (F4).
 */
export function QuantityRulesCard() {
  const minPlise = useCatalogStore((state) => state.settings.minPliseM2);
  const minMechanical = useCatalogStore((state) => state.settings.minMechanicalM2);
  const roundStep = useCatalogStore((state) => state.settings.quantityRoundStep);
  const setMinPliseM2 = useCatalogStore((state) => state.setMinPliseM2);
  const setMinMechanicalM2 = useCatalogStore((state) => state.setMinMechanicalM2);
  const setQuantityRoundStep = useCatalogStore((state) => state.setQuantityRoundStep);

  const [keypad, setKeypad] = useState<{ key: RuleKey; rect: Rect } | null>(null);

  const current = keypad?.key === 'minPlise' ? minPlise : keypad?.key === 'minMechanical' ? minMechanical : roundStep;
  const label = keypad?.key === 'minPlise' ? 'Plise minimum' : keypad?.key === 'minMechanical' ? 'Diğer mekanik minimum' : 'Yuvarlama adımı';

  function submit(value: number | null) {
    if (keypad?.key === 'minPlise') setMinPliseM2(value);
    else if (keypad?.key === 'minMechanical') setMinMechanicalM2(value);
    else setQuantityRoundStep(value);
  }

  return (
    <View className="gap-3 rounded-[14px] border border-line-softer bg-white px-5 py-[18px]">
      <AppText variant="label" className="font-sans-bold" style={{ letterSpacing: 1.2 }}>
        Miktar Kuralları
      </AppText>

      <RuleField label="Plise minimum (m²)" unitSuffix="m²" value={minPlise} onOpen={(rect) => setKeypad({ key: 'minPlise', rect })} />
      <RuleField
        label="Diğer mekanik minimum (m²)"
        unitSuffix="m²"
        value={minMechanical}
        onOpen={(rect) => setKeypad({ key: 'minMechanical', rect })}
      />
      <RuleField
        label="Yuvarlama adımı"
        unitSuffix="mt / m²"
        value={roundStep}
        minDecimals={2}
        onOpen={(rect) => setKeypad({ key: 'roundStep', rect })}
      />

      <AppText variant="subtitle" className="text-[13.5px]">
        Boş bırakılan kural uygulanmaz. Yuvarlama önerilen miktarı adımın katına yukarı yuvarlar (adım 0,10 ise 1,21 → 1,30), sonra
        minimum uygulanır. Diğer mekanik: stor, dikey stor, zebra, jaluzi, tül stor. Usta siparişte miktarı elle düzeltebilir.
      </AppText>

      {keypad !== null && (
        <NumericKeypad
          key={keypad.key}
          fieldLabel={label}
          currentValue={current}
          fieldRect={keypad.rect}
          onSubmit={submit}
          onClose={() => setKeypad(null)}
          unitSuffix={keypad.key === 'roundStep' ? 'mt / m²' : 'm²'}
        />
      )}
    </View>
  );
}
