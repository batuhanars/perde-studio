/**
 * Kayıtta onaylanan belgeler: adresler ve sürümler tek yerde.
 * Adresler site turunda değişecek; sürüm, metin değişince elle artırılır (onay kaydına yazılır).
 */
export const LEGAL_DOCUMENTS = {
  kvkk: { url: 'https://perdestudio.com.tr/kvkk', version: '2027-01-v1' },
  terms: { url: 'https://perdestudio.com.tr/kullanim-kosullari', version: '2027-01-v1' },
} as const
