import { useRef, useState } from 'react';
import { Pressable, View } from 'react-native';

import type { Rect } from '../../components/shared/keypadPosition';
import { NumericKeypad } from '../../components/shared/NumericKeypad';
import { AppText } from '../../components/ui/AppText';
import { formatMeasurement } from '../../domain/measurement';
import { useCatalogStore } from '../../store/catalogStore';
import { TOUCH } from '../../theme/layout';

/**
 * "Kumaş Payı" kartı (Fiyat contract §5c, F10): tek alan "Kesimde eklenen
 * pay", santim. Dokununca mevcut `NumericKeypad` açılır ("Sil" payı boşaltır,
 * `null`, sıfırlamaz). Boşken "—" ve neden metni.
 */
export function AllowanceCard() {
  const allowance = useCatalogStore((state) => state.settings.fabricAllowanceCm);
  const setFabricAllowance = useCatalogStore((state) => state.setFabricAllowance);

  const fieldRef = useRef<View>(null);
  const [fieldRect, setFieldRect] = useState<Rect | null>(null);

  function openKeypad() {
    fieldRef.current?.measureInWindow((x, y, width, height) => setFieldRect({ x, y, width, height }));
  }

  return (
    <View className="flex-1 gap-3 rounded-[14px] border border-line-softer bg-white px-5 py-[18px]">
      <AppText variant="label" className="font-sans-bold" style={{ letterSpacing: 1.2 }}>
        Kumaş Payı
      </AppText>

      <View className="gap-1.5">
        <AppText variant="subtitle" className="font-sans-semibold text-[14.5px] text-text-muted">
          Kesimde eklenen pay
        </AppText>
        <Pressable
          ref={fieldRef}
          onPress={openKeypad}
          accessibilityLabel="Kesimde eklenen pay"
          className="flex-row items-center justify-between rounded-xl border-[1.5px] border-line-strong bg-surface-raised px-4"
          style={{ height: TOUCH.fieldHeight }}
        >
          <AppText variant="measurement" className="font-num-semibold text-[22px]">
            {allowance === null ? '—' : formatMeasurement(allowance)}
          </AppText>
          <AppText variant="body" className="font-sans-semibold text-[15px] text-text-muted">
            cm
          </AppText>
        </Pressable>
        {allowance === null && (
          <AppText variant="subtitle" className="text-[13.5px]">
            Girilmezse kumaşta önerilen miktar hesaplanmaz.
          </AppText>
        )}
      </View>

      <AppText variant="subtitle" className="text-[13.5px]">
        Önerilen miktar = genişlik × pile katsayısı + pay. Usta siparişte düzeltebilir.
      </AppText>

      {fieldRect !== null && (
        <NumericKeypad
          fieldLabel="Kesimde eklenen pay"
          currentValue={allowance}
          fieldRect={fieldRect}
          onSubmit={(value) => setFabricAllowance(value)}
          onClose={() => setFieldRect(null)}
          unitSuffix="cm"
        />
      )}
    </View>
  );
}
