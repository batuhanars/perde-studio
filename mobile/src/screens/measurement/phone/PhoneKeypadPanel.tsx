import { useState } from 'react';
import { Pressable, useWindowDimensions, View } from 'react-native';

import type { MeasureTarget } from '@shared/domain/measureTabOrder';
import type { LengthUnit } from '@shared/domain/measurement';
import type { Window } from '@shared/domain/types';

import { KeypadKeys } from '../../../components/shared/KeypadKeys';
import { useKeypadInput } from '../../../components/shared/useKeypadInput';
import { AppText } from '../../../components/ui/AppText';
import { useMeasurementStore } from '../../../store/measurementStore';
import { phoneKeyHeight, TOUCH } from '../../../theme/layout';
import { fieldLabel, fieldValue } from './phoneFields';

interface PhoneKeypadPanelProps {
  win: Window;
  field: MeasureTarget;
  unit: LengthUnit;
  onUnitChange: (unit: LengthUnit) => void;
  /** "Tamam" kabul edildi. `wasEmpty`: alan açıldığında boştu (sıradaki boşa geçilir); doluysa düzeltmedir, kapanır. */
  onDone: (wasEmpty: boolean) => void;
  onDeleteSegment: (segmentId: string) => void;
}

/**
 * Altta sabit tuş takımı (§3/5). Alan başına `key` ile yeniden kurulur: yarım yazılmış değer başka alana,
 * pencereye ya da odaya geçince yazılmadan düşer. Birim üstte tutulur, alanlar arasında korunur.
 */
export function PhoneKeypadPanel({ win, field, unit, onUnitChange, onDone, onDeleteSegment }: PhoneKeypadPanelProps) {
  const screenHeight = useWindowDimensions().height;
  const [wasEmpty] = useState(() => fieldValue(win, field) === null);
  const { state, display, press, setUnit } = useKeypadInput({
    currentValue: fieldValue(win, field),
    initialUnit: unit,
    onSubmit: (value) => {
      const store = useMeasurementStore.getState();
      if (field.kind === 'width') store.setSegmentWidth(field.windowId, field.segmentId, value);
      else store.setWindowHeight(field.windowId, field.side, value);
    },
  });

  function handleKey(label: string) {
    if (press(label)) onDone(wasEmpty);
  }

  function toggleUnit() {
    const next: LengthUnit = state.unit === 'cm' ? 'm' : 'cm';
    setUnit(next);
    onUnitChange(next);
  }

  const unitText = state.unit === 'cm' ? 'cm' : 'mt';

  return (
    <View className="gap-1.5 border-t border-line bg-surface px-2 pb-2 pt-1">
      <View className="flex-row items-center gap-2 px-1" style={{ height: TOUCH.buttonMin }}>
        <AppText numberOfLines={1} className="font-sans-semibold text-[15px] text-text-secondary">
          {fieldLabel(win, field)}
        </AppText>
        {field.kind === 'width' && (
          <Pressable
            onPress={() => onDeleteSegment(field.segmentId)}
            accessibilityRole="button"
            className="items-center justify-center rounded-lg bg-danger-bg px-2.5"
            style={{ height: TOUCH.rowMin }}
          >
            <AppText className="font-sans-semibold text-[14px] text-danger-fg">Parçayı Sil</AppText>
          </Pressable>
        )}
        <AppText
          variant="measurement"
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={0.5}
          accessibilityLiveRegion="polite"
          className={`flex-1 text-right font-num-bold text-[27px] ${
            display.isReference ? (display.isMissing ? 'text-eksik-text' : 'text-text-muted') : 'text-text'
          }`}
        >
          {display.text}
        </AppText>
        <Pressable
          onPress={toggleUnit}
          accessibilityRole="button"
          accessibilityLabel={`Birim: ${unitText}`}
          className="items-center justify-center rounded-lg bg-primary-light"
          style={{ width: TOUCH.buttonMin, height: TOUCH.rowMin }}
        >
          <AppText className="font-sans-bold text-[16px] text-primary">{unitText}</AppText>
        </Pressable>
      </View>
      <KeypadKeys onPress={handleKey} keyHeight={phoneKeyHeight(screenHeight)} compact />
    </View>
  );
}
