/**
 * Derleme anahtarı ve Supabase ortamı (Kimlik K2, contract §3). `process.env`'e
 * bakan TEK dosya. `EXPO_PUBLIC_*` değerleri Metro derlemede metne gömer; bu
 * yüzden her biri sabit bir erişimle okunmalı (dinamik `process.env[name]` gömülmez).
 */
export const AUTH_ENABLED: boolean = process.env.EXPO_PUBLIC_AUTH_ENABLED === '1';
export const SUPABASE_URL: string = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
export const SUPABASE_KEY: string = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '';

/** Anahtar açıkken URL ve KEY'in ikisi de dolu mu (geliştirici hatası sessiz geçmesin). */
export function isRemoteConfigured(): boolean {
  return SUPABASE_URL.trim() !== '' && SUPABASE_KEY.trim() !== '';
}
