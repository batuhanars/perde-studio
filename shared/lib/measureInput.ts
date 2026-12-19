import { parseNum } from '../domain/measurement';
import type { Measurement } from '../domain/types';

/**
 * Sayı kutusu metni → ölçü (Web D4a): tabletin tuş takımıyla AYNI kural (`parseNum` + satır içi toplama, virgül ondalık).
 * - Boş ya da yalnız boşluk: `{ ok: true, value: null }` (boş ölçü `null`'dır, `0` değil; kural 1).
 * - "180", "5,60", "180+5": sayı. `+` sonrası boşsa ("180+") birinci terim kalır (niyet 180'dir).
 * - Ayrıştırılamayan metin ("abc", "1e3", "-5", "1+2+3"): `{ ok: false }`, kutu hatalı görünür, hiçbir şey yazılmaz.
 * Ham `Number()` yok; her terim `parseNum`dan geçer.
 */
export type MeasureInputResult = { ok: true; value: Measurement } | { ok: false };

export function parseMeasureInput(text: string): MeasureInputResult {
  const trimmed = text.trim();
  if (trimmed === '') return { ok: true, value: null };
  const terms = trimmed.split('+');
  if (terms.length > 2) return { ok: false };
  const first = parseNum(terms[0]);
  if (first === null) return { ok: false };
  if (terms.length === 1) return { ok: true, value: first };
  if (terms[1].trim() === '') return { ok: true, value: first };
  const second = parseNum(terms[1]);
  return second === null ? { ok: false } : { ok: true, value: first + second };
}
