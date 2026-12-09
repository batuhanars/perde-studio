/**
 * Kalıcılık katmanının veritabanı arayüzü (contract §4, K8).
 *
 * Bu dosya `expo-sqlite`'ı import ETMEZ. Üretimde `expoDb.ts`, testte
 * `testing/nodeDb.ts` bu arayüzü gerçekler; katmanın geri kalanı yalnız bunu
 * bilir.
 */
export type SqlValue = string | number | null;

export interface Db {
  /** Parametresiz, çok ifadeli SQL (migration). */
  exec(sql: string): void;
  run(sql: string, params: readonly SqlValue[]): void;
  all<T>(sql: string, params?: readonly SqlValue[]): T[];
  /** Hata atarsa geri sarar ve hatayı yeniden atar (K3). */
  transaction(work: () => void): void;
  /** Bağlantıyı kapatır (F1-11: aday yedek dosyası açılıp kapatılır). */
  close(): void;
}
