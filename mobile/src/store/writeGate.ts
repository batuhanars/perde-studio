/**
 * Salt okunur mod kapısı (Tablet W5b, contract §2). Abonelik toleransı da bitince (`access.kind === 'readOnly'`)
 * verinin tamamı okunur, hiçbir yazma eylemi çalışmaz. Kilitli sipariş korumasının ikizi: kapı store eylemlerinin
 * girişindedir, ekranlar yalnız görünümü uyarlar. `authStore` bayrağı yazar, store'lar yalnız okur (döngüsel import yok).
 */
let readOnly = false;

export function setReadOnlyMode(value: boolean): void {
  readOnly = value;
}

export function isReadOnlyMode(): boolean {
  return readOnly;
}

export interface WriteGateOptions {
  /** Salt okunurken de çalışan eylemler: seçim/arayüz durumu ve sunucudan yükleme (`hydrate*`). */
  allow?: readonly string[];
  /** Reddedilen eylemin dönüş değeri (tür `void` değilse); verilmeyen eylem `undefined` döner. */
  fallbacks?: Readonly<Record<string, unknown>>;
}

/**
 * Eylem nesnesindeki her fonksiyonu sarar: salt okunurken eylem çalışmaz, state'e dokunmaz, `fallbacks`teki değeri döner.
 * `allow` listesindekiler ve fonksiyon olmayan alanlar (state) olduğu gibi kalır.
 */
export function guardWrites<T extends object>(actions: T, options: WriteGateOptions = {}): T {
  const allow = new Set(options.allow ?? []);
  const fallbacks = options.fallbacks ?? {};
  const guarded: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(actions)) {
    if (typeof value !== 'function' || allow.has(name)) {
      guarded[name] = value;
      continue;
    }
    const action = value as (...args: unknown[]) => unknown;
    guarded[name] = (...args: unknown[]) => (readOnly ? fallbacks[name] : action(...args));
  }
  return guarded as T;
}
