/** Sunucunun `numeric(10,2)` sınırı. */
export const MAX_AMOUNT = 99_999_999.99

const TR_GROUPED = /^\d{1,3}(\.\d{3})+(,\d{1,2})?$/
const TR_PLAIN = /^\d+(,\d{1,2})?$/
const DOT_DECIMAL = /^\d+\.\d{1,2}$/

/**
 * Kullanıcının yazdığı tutarı sayıya çevirir. Türkçe ondalık ayracı virgüldür ("1.400,50",
 * "999,5", "999"); ham `Number()` virgülü tanımaz. Nokta tek başına yalnız iki haneye kadar
 * ondalık olarak kabul edilir ("999.5"). Geçersiz ya da boşsa `null`.
 */
export function parseAmount(input: string): number | null {
  const text = input.replace(/[\s₺]/g, '')
  if (text === '') return null
  let normalized: string
  if (TR_GROUPED.test(text)) normalized = text.replaceAll('.', '').replace(',', '.')
  else if (TR_PLAIN.test(text)) normalized = text.replace(',', '.')
  else if (DOT_DECIMAL.test(text)) normalized = text
  else return null
  const value = parseFloat(normalized)
  return Number.isFinite(value) ? value : null
}

/** Girişe geri yazmak için: 999 → "999,00". */
export function amountToInput(amount: number): string {
  return amount.toFixed(2).replace('.', ',')
}
