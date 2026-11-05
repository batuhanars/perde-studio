import { useState } from 'react';
import { View } from 'react-native';

import type { Rect } from '../../components/shared/keypadPosition';
import { NumericKeypad } from '../../components/shared/NumericKeypad';
import { AppText } from '../../components/ui/AppText';
import { useCatalogStore } from '../../store/catalogStore';
import { RuleField } from './QuantityRulesCard';

/**
 * "Çizim Ayarları" kartı (Teslim Revize AI): perdecinin ayarı, hazır değer yok. Şimdilik tek alan, jaluzi kurdele
 * aralığı (cm). Boş = girilmedi ("Sil" alanı boşaltır, sıfırlamaz); sıfır ve negatif kabul edilmez. Yalnız çizimi
 * etkiler, fiyata girmez.
 */
export function DrawingSettingsCard() {
  const spacing = useCatalogStore((state) => state.settings.ribbonSpacingCm);
  const setRibbonSpacingCm = useCatalogStore((state) => state.setRibbonSpacingCm);
  const [keypadRect, setKeypadRect] = useState<Rect | null>(null);

  return (
    <View className="gap-3 rounded-[14px] border border-line-softer bg-white px-5 py-[18px]">
      <AppText variant="label" className="font-sans-bold" style={{ letterSpacing: 1.2 }}>
        Çizim Ayarları
      </AppText>

      <RuleField label="Kurdele aralığı" unitSuffix="cm" value={spacing} onOpen={setKeypadRect} />

      <AppText variant="subtitle" className="text-[13.5px]">
        Jaluzide bu aralıkla kurdele çizilir. Boş bırakılırsa 2 kurdele çizilir. Yalnız çizimi etkiler, fiyatı değiştirmez.
      </AppText>

      {keypadRect !== null && (
        <NumericKeypad
          fieldLabel="Kurdele aralığı"
          currentValue={spacing}
          fieldRect={keypadRect}
          onSubmit={setRibbonSpacingCm}
          onClose={() => setKeypadRect(null)}
          unitSuffix="cm"
        />
      )}
    </View>
  );
}
