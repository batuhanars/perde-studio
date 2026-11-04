/**
 * Müşteri T.C. Kimlik No girişi (Teslim Revize P2). Yalnız sözleşme kaydında durur
 * (`OrderContract.customerNationalId`); müşteri kartına, arama dizinine ve log'a
 * girmez. Checksum doğrulaması yok (kapsam dışı): kural yalnız uzunluk.
 */

export const NATIONAL_ID_LENGTH = 11;

/** Girişten yalnız rakamları bırakır, en çok 11 hane. */
export function filterNationalIdInput(text: string): string {
  return text.replace(/[^0-9]/g, '').slice(0, NATIONAL_ID_LENGTH);
}

/** Boş ya da tam 11 hane geçerli; 1-10 hane geçersiz (Onayla pasif). */
export function isNationalIdValid(value: string): boolean {
  return value === '' || (value.length === NATIONAL_ID_LENGTH && /^[0-9]+$/.test(value));
}

/** Saklanacak değer: geçerliyse 11 hane, boşsa `null`; geçersiz giriş `undefined` (reddedilir). */
export function normalizeNationalId(value: string): string | null | undefined {
  const digits = filterNationalIdInput(value);
  if (digits === '') return null;
  return digits.length === NATIONAL_ID_LENGTH ? digits : undefined;
}
