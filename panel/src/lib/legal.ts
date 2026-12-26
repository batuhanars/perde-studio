/**
 * Kayıtta onaylanan belgeler: adresler ve sürümler tek yerde.
 * Adresler site turunda değişecek; sürüm, metin değişince elle artırılır (onay kaydına yazılır).
 */
export const LEGAL_DOCUMENTS = {
  kvkk: { url: 'https://perdestudio.com.tr/kvkk', version: '2026-12-v3' },
  terms: { url: 'https://perdestudio.com.tr/kullanim-kosullari', version: '2026-12-v4' },
} as const
