import {
  evaluateKeypadInput,
  evaluateKeypadInputInUnit,
  isEmptyKeypadInput,
  type KeypadInput,
  type LengthUnit,
} from '@shared/domain/measurement';
import type { Measurement } from '@shared/domain/types';

import { keypadLimitViolation } from './keypadNote';

/**
 * Tuş takımının giriş durumu ve tuş kuralları (F0-7). Tabletin açılır kutusu (`NumericKeypad`) ile telefonun
 * sabit paneli aynı yolu kullanır (Telefon T0 §4). Saf: her tuş yeni durum döndürür.
 */
export interface KeypadState extends KeypadInput {
  unit: LengthUnit;
  /**
   * Saklı değerin CANLI kopyası (G10j-1): giriş boşken soluk gösterilir, "Sil" bunu da `null` yapar.
   * Girişe ön-doldurulmaz (G4b): alanda `9` varken `6` yazmak `96` üretmesin.
   */
  referenceValue: Measurement;
  /** Son "Tamam"ın reddedilme nedeni; sonraki tuşta kalkar. */
  violation: 'min' | 'max' | null;
}

export interface KeypadRules {
  /** Ölçü olmayan alan: değer olduğu gibi döner, birim dönüşümü yok. */
  unitless?: boolean;
  min?: number;
  max?: number;
}

export interface KeypadPressResult {
  state: KeypadState;
  /** Tanımlıysa store'a yazılacak değer (`null` = alanı boşalt). */
  submit?: Measurement;
  /** "Tamam" kabul edildi: alanla iş bitti. */
  done: boolean;
}

export function emptyKeypadState(currentValue: Measurement, unit: LengthUnit = 'cm'): KeypadState {
  return { a: '', op: null, b: '', unit, referenceValue: currentValue, violation: null };
}

export function pressKeypadKey(current: KeypadState, label: string, rules: KeypadRules = {}): KeypadPressResult {
  const state: KeypadState = label === 'Tamam' ? current : { ...current, violation: null };

  if (label === 'Sil') {
    // F0-6: alanı BOŞALTIR (null), sıfırlamaz.
    return { state: { ...state, a: '', op: null, b: '', referenceValue: null }, submit: null, done: false };
  }
  if (label === '⌫') {
    const next = state.op !== null ? { ...state, b: state.b.slice(0, -1) } : { ...state, a: state.a.slice(0, -1) };
    return { state: next, done: false };
  }
  if (label === '+') {
    // Zaten açıksa bir şey yapmaz.
    return { state: state.op === null ? { ...state, op: '+', b: '' } : state, done: false };
  }
  if (label === 'Tamam') {
    // G4b: hiçbir şey yazılmadan Tamam saklı değeri KORUR.
    if (isEmptyKeypadInput(state)) return { state, done: true };
    const value = rules.unitless ? evaluateKeypadInput(state) : evaluateKeypadInputInUnit(state, state.unit);
    const violation = keypadLimitViolation(value, { min: rules.min, max: rules.max });
    // Sınır aşıldı: yazılmaz, alan açık kalır (A-d, AG).
    if (violation === 'max' || violation === 'min') return { state: { ...state, violation }, done: false };
    return { state, submit: value, done: true };
  }
  // Rakam veya virgül.
  const next = state.op !== null ? { ...state, b: state.b + label } : { ...state, a: state.a + label };
  return { state: next, done: false };
}
