/** Telefon girişi: rakamlara indirgenir; geçerli olan 10-11 hanedir (sunucudaki kuralla aynı). */
export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '')
}

export function isValidPhone(value: string): boolean {
  return /^\d{10,11}$/.test(digitsOnly(value))
}
