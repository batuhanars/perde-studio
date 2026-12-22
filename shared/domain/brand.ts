/**
 * Marka (Teslim Revize BB, Marka 1): firma geneli marka kaydı; tedarikçi bilgisi markaya bağlıdır.
 * Model ayrı tablo DEĞİLDİR (`fabrics.model` kalır). `brandKey` bulutta `app.brand_key(text)` ile BİREBİR aynı sonucu verir
 * (`supabase/migrations/20261223000000_brands.sql`); iki tarafın ortak örnekleri `brand.test.ts` ve `supabase/tests/brands.test.sql`.
 */
export interface Brand {
  id: string;
  name: string;
  supplierName: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  note: string | null;
  createdAt: string;
  archivedAt: string | null;
}

/** Türkçe harf katlama (SQL `translate` ile aynı eşleme): İ I ı -> i, Ç ç -> c, Ğ ğ -> g, Ö ö -> o, Ş ş -> s, Ü ü -> u. */
const TURKISH_FOLD: Readonly<Record<string, string>> = {
  İ: 'i',
  I: 'i',
  ı: 'i',
  Ç: 'c',
  ç: 'c',
  Ğ: 'g',
  ğ: 'g',
  Ö: 'o',
  ö: 'o',
  Ş: 's',
  ş: 's',
  Ü: 'u',
  ü: 'u',
};

/**
 * Marka eşleme anahtarı: trim -> Türkçe harf katlama -> küçük harf (yerel ayarsız, katlamadan SONRA ASCII) ->
 * `[a-z0-9]` dışındaki her şeyi sil. "Dowry Art" = "DowryArt" = "dowryart"; "Taç" = "Tac" = "TAÇ" = "tac".
 */
export function brandKey(name: string): string {
  let folded = '';
  for (const char of name.trim()) folded += TURKISH_FOLD[char] ?? char;
  return folded.toLowerCase().replace(/[^a-z0-9]/g, '');
}
