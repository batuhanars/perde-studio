import { useRef, useState } from 'react';

import { computeKeypadDisplay, computeUnitlessKeypadDisplay, type LengthUnit } from '@shared/domain/measurement';
import type { Measurement } from '@shared/domain/types';

import { emptyKeypadState, type KeypadRules, type KeypadState, pressKeypadKey } from './keypadInput';

interface UseKeypadInputOptions extends KeypadRules {
  /** Alanın düzenleme öncesi değeri; yalnız İLK referans (alan değişince çağıran `key` ile sıfırlar). */
  currentValue: Measurement;
  initialUnit?: LengthUnit;
  onSubmit: (value: Measurement) => void;
}

/** `keypadInput` kurallarının React durumu. `press` "Tamam" kabul edilince `true` döner. */
export function useKeypadInput({ currentValue, initialUnit, unitless, min, max, onSubmit }: UseKeypadInputOptions) {
  const [state, setState] = useState<KeypadState>(() => emptyKeypadState(currentValue, initialUnit));
  // Art arda iki tuş yeniden render'dan önce gelebilir: güncel durum ref'te tutulur.
  const stateRef = useRef(state);

  function update(next: KeypadState) {
    stateRef.current = next;
    setState(next);
  }

  function press(label: string): boolean {
    const result = pressKeypadKey(stateRef.current, label, { unitless, min, max });
    update(result.state);
    if (result.submit !== undefined) onSubmit(result.submit);
    return result.done;
  }

  function setUnit(unit: LengthUnit) {
    update({ ...stateRef.current, unit });
  }

  const display = unitless
    ? computeUnitlessKeypadDisplay(state, state.referenceValue)
    : computeKeypadDisplay(state, state.referenceValue);

  return { state, display, press, setUnit };
}
