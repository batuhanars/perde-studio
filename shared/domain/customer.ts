/**
 * Müşteri veri modeli ve saf domain kuralları (Sipariş Akışı Tur 1a, contract §6, §7a).
 *
 * `types.ts`e bilerek konmadı — o dosyanın kendi JSDoc'u Faz 0'ın ölçü
 * tuvaline özgü kapsamı ("müşteri, sipariş … buraya şimdiden konmuyor")
 * tanımlıyor; Faz 1'in müşteri/sipariş hiyerarşisi kendi dosyasında yaşıyor,
 * diğer domain dosyaları (`template.ts`, `product.ts`, `mark.ts`) gibi.
 */

import { normalizeOptionalText, toTurkishUpperCase } from '../lib/text';

/**
 * Müşteri (F1-1). `id` kimlik — RAM'de üretilir, kalıcılık gelince
 * (Faz 1'in başka bir turu) aynı kalır.
 *
 * `phone`/`address` `null` olabilir: CLAUDE.md kural 1'in aynısı — boş alan
 * `null`dur, `""` değil. Ad + telefon + adres YENİ GİRİŞTE uygulamada
 * zorunludur (Sipariş Akışı §14, Kalıcılık contract §6d: `isCustomerInputComplete`,
 * store da reddeder). Veri modelinde nullable kalır: eski/yüklenen kayıtta
 * boş alan reddedilmez, ekranda "—" ve pasif Ara/Konum olarak görünür.
 */
export interface Customer {
  id: string;
  name: string;
  phone: string | null;
  address: string | null;
  /** ISO tarih — oluşturulduğu an. */
  createdAt: string;
  /**
   * Arşivlendiği an (ISO), `null` = aktif (Kalıcılık contract §2/K5, §5).
   * Silme değil: kayıt durur, yalnız listelerden süzülür. Müşteri
   * arşivlenince aktif siparişlerine aynı değer yazılır (§6c).
   */
  archivedAt: string | null;
}

/**
 * Müşteri girişi tamam mı (Sipariş Akışı §14, Kalıcılık contract §6d): ad,
 * telefon ve adres — üçü de kırpma sonrası dolu olmalı. "Yeni Müşteri" /
 * düzenleme kutusunun `Kaydet` durumu ve store'un reddi bu tek kuralı
 * kullanır. Telefon biçimi doğrulanmaz (§14/4), yalnız boş olamaz.
 */
export function isCustomerInputComplete(input: { name: string; phone: string; address: string }): boolean {
  return (
    normalizeOptionalText(input.name) !== null &&
    normalizeOptionalText(input.phone) !== null &&
    normalizeOptionalText(input.address) !== null
  );
}

/** Müşteri formunun kırpılmış, tam değerleri. */
export interface CustomerFields {
  name: string;
  phone: string;
  address: string;
}

/**
 * Müşteri girişini normalleştirir (Web D2 §3): üç alan kırpılır; biri boşsa `null` (müşteri oluşmaz / güncelleme
 * uygulanmaz). Tablet store ve web paneli bu tek fonksiyonu kullanır.
 */
export function normalizeCustomerInput(input: { name: string; phone: string; address: string }): CustomerFields | null {
  if (!isCustomerInputComplete(input)) return null;
  return { name: input.name.trim(), phone: input.phone.trim(), address: input.address.trim() };
}

/** Yeni aktif müşteri kaydı kurar; giriş eksikse `null`. Saf: kimlik ve tarih çağırandan gelir. */
export function newCustomer(input: { id: string; createdAt: string; name: string; phone: string; address: string }): Customer | null {
  const fields = normalizeCustomerInput(input);
  if (fields === null) return null;
  return { id: input.id, ...fields, createdAt: input.createdAt, archivedAt: null };
}

/** Kayıt arşivli mi (Kalıcılık contract §5). Müşteri ve sipariş için ortak. */
export function isArchived(record: { archivedAt: string | null }): boolean {
  return record.archivedAt !== null;
}

/**
 * Arşivlenmemiş müşteriler (contract §5). Selector içinde ÇAĞRILMAZ
 * (§7c-4 dersi: her çağrıda yeni dizi dönen selector Zustand'ı sonsuz
 * render'a sokar); render gövdesinde ya da `useMemo`da kullanılır.
 */
export function activeCustomers<T extends { archivedAt: string | null }>(customers: readonly T[]): T[] {
  return customers.filter((customer) => !isArchived(customer));
}

/** Müşteri listesi filtre çipleri (contract §7a: yalnız "Tümü"/"Bu ay", "Eksik ölçü" çizilmez). */
export type CustomerFilter = 'all' | 'thisMonth';

/** Türkçe'ye özgü küçük harfe çevrilince kalıcı hale gelen aksan işaretleri. */
const TURKISH_DIACRITICS: Record<string, string> = {
  ç: 'c',
  ğ: 'g',
  ı: 'i',
  ö: 'o',
  ş: 's',
  ü: 'u',
};

/**
 * Bir metni arama karşılaştırması için sadeleştirir: Türkçe kurallara göre
 * küçültür (`İ` → `i`, `I` → `ı` — `String.prototype.toLowerCase()` bunu
 * YANLIŞ yapar: `'İ'.toLowerCase()` iki karakterli `"i̇"` üretir, tek `"i"`
 * değil, bu da alt dizge eşleşmesini kırar), sonra Türkçe aksanlı harfleri
 * ASCII karşılığına indirger (`ç`→`c` vb.) — böylece "Çetin" araması "cetin"
 * yazan bir kullanıcıyı da bulur (contract §7a: "büyük/küçük harf ve Türkçe
 * karakter duyarsız").
 */
export function foldTurkish(text: string): string {
  // `toLocaleLowerCase('tr-TR')` ~700 kat yavaş (Arama Hızı H1-a): `İ`/`I`
  // açıkça değiştirilir, kalanı yerel ayarsız küçültülür. Sonuç eski
  // uygulamayla birebir aynıdır (kâhin testi: `customer.test.ts`).
  return text
    .replace(/İ/g, 'i')
    .replace(/I/g, 'ı')
    .toLowerCase()
    .replace(/[çğıöşü]/g, (char) => TURKISH_DIACRITICS[char] ?? char);
}

/** Müşteri adının katlanmış hâli, müşteri nesnesine bağlı (H1-b). Ad değişirse yeniden katlanır; `warmArchiveSearch` önceden ısıtmak için de çağırır (H3-c). */
const foldedNameCache = new WeakMap<object, { name: string; folded: string }>();

export function foldedCustomerName(customer: Pick<Customer, 'name'>): string {
  const cached = foldedNameCache.get(customer);
  if (cached !== undefined && cached.name === customer.name) return cached.folded;
  const folded = foldTurkish(customer.name);
  foldedNameCache.set(customer, { name: customer.name, folded });
  return folded;
}

/**
 * `matchesCustomerSearch`in içe dönük hâli (H1-c): sorgu çağıran tarafta bir
 * kez kırpılıp katlanır, müşteri başına yeniden katlanmaz. `query` kırpılmış
 * ve boş değil; `foldedQuery` onun `foldTurkish`i.
 */
export function matchesFoldedCustomerSearch(
  customer: Pick<Customer, 'name' | 'phone'>,
  query: string,
  foldedQuery: string
): boolean {
  if (foldedCustomerName(customer).includes(foldedQuery)) return true;
  return matchesPhoneQuery(customer.phone, query);
}

/**
 * Müşteri arama kutusunun eşleştirme kuralı (contract §7a: "Ad ve telefonda
 * arar; büyük/küçük harf ve Türkçe karakter duyarsız"). Boş sorgu her
 * müşteriyle eşleşir (sınır durumu: arama kutusu boşken liste tam görünür).
 * Telefon karşılaştırması `matchesPhoneQuery` (yalnız rakamlar).
 */
export function matchesCustomerSearch(customer: Pick<Customer, 'name' | 'phone'>, rawQuery: string): boolean {
  const query = rawQuery.trim();
  if (query === '') return true;
  return matchesFoldedCustomerSearch(customer, query, foldTurkish(query));
}

/** Telefon sorgusu sayılan metin: yalnız rakam, boşluk, `+`, `-`, parantez; en az bir rakam (Arşiv Arama A-a). */
const PHONE_QUERY_PATTERN = /^[\d\s+\-()]+$/;

function digitsOf(text: string): string {
  return text.replace(/\D/g, '');
}

/**
 * Telefon eşleşmesi (Arşiv Arama A-a): sorgu telefon biçimindeyse (rakam ve
 * ayraç) yalnız RAKAMLAR karşılaştırılır — "0500 123" de "05001234567"yi
 * bulur. Harfli sorguda kural devreye girmez. Telefon `null` ise eşleşmez.
 */
export function matchesPhoneQuery(phone: string | null, rawQuery: string): boolean {
  if (phone === null) return false;
  const query = rawQuery.trim();
  if (!PHONE_QUERY_PATTERN.test(query)) return false;
  const queryDigits = digitsOf(query);
  return queryDigits !== '' && digitsOf(phone).includes(queryDigits);
}

/**
 * Adın ilk iki kelimesinin baş harflerini üretir (contract §7a: "Baş harfler
 * addan türer (ilk iki kelimenin ilk harfi)"), Türkçe büyütme kurallarıyla
 * (`i` → `İ`, `ı` → `I`). Tek kelimelik ad → tek harf; boş/yalnız boşluk ad
 * → boş dize (sınır durumu — `name` zorunlu alan olduğu için pratikte
 * oluşmaz, ama fonksiyon kendi başına savunmalı).
 */
export function initialsFromName(name: string): string {
  const words = name.trim().split(/\s+/).filter((word) => word.length > 0);
  const letters = words.slice(0, 2).map((word) => word[0]);
  return toTurkishUpperCase(letters.join(''));
}

/**
 * Müşterinin bu ay oluşturulup oluşturulmadığı (contract §7a: "Bu ay"
 * çipi). `now` test edilebilirlik için parametreli — gerçek zamanı okumak
 * saf fonksiyonu kirletir.
 */
export function isCreatedThisMonth(createdAt: string, now: Date = new Date()): boolean {
  const created = new Date(createdAt);
  return created.getFullYear() === now.getFullYear() && created.getMonth() === now.getMonth();
}

/**
 * Müşteri sırası: en yeni üstte (Teslim D-a). `createdAt` azalan; eşitlikte
 * `id` artan (sonuç her çağrıda aynı çıksın). ISO dizgeleri sözlük sırasıyla
 * zaman sırasıdır.
 */
export function compareCustomersNewestFirst(a: Pick<Customer, 'id' | 'createdAt'>, b: Pick<Customer, 'id' | 'createdAt'>): number {
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * Müşteri listesine arama + filtre çipini birlikte uygular (contract §7a).
 * Sonuç en yeni müşteri üstte sıralanır (Teslim D-a); filtre ve arama sırayı
 * değiştirmez.
 */
export function filterCustomers(
  customers: readonly Customer[],
  options: { query: string; filter: CustomerFilter },
  now: Date = new Date()
): Customer[] {
  return customers
    .filter((customer) => options.filter === 'all' || isCreatedThisMonth(customer.createdAt, now))
    .filter((customer) => matchesCustomerSearch(customer, options.query))
    .sort(compareCustomersNewestFirst);
}

/**
 * "Ara" düğmesinin `tel:` bağlantısını üretir (Sipariş Akışı Tur 1b, contract
 * §7b: "Linking ile açılır, yeni paket eklenmez"). Yalnız DOLU bir telefon
 * numarası için çağrılır — `null` durumunda düğme zaten görünürde pasiftir
 * (`canCallCustomer`), çağıran taraf bu fonksiyonu hiç tetiklemez.
 */
export function phoneCallUrl(phone: string): string {
  return `tel:${phone}`;
}

/**
 * "Konum" düğmesinin harita sorgusu bağlantısını üretir (contract §7b).
 * `geo:` — Android'in kendi Intent şeması (CLAUDE.md: hedef Android tablet),
 * cihazın varsayılan harita uygulamasını adres aramasıyla açar. Yeni paket
 * eklenmedi, `Linking` RN çekirdeğinin kendi modülü.
 */
export function addressMapUrl(address: string): string {
  return `geo:0,0?q=${encodeURIComponent(address)}`;
}

/** Web paneli için harita bağlantısı (`geo:` masaüstü tarayıcıda açılmaz). Tabletin `addressMapUrl`i değişmez. */
export function addressWebMapUrl(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

/**
 * Telefon `null` ise "Ara" düğmesi görünürde pasiftir (contract §7b:
 * "ustanın boşuna dokunmaması için") — saf karar, `CustomerInfoCard` bunu
 * hem görsel hem işlevsel (dokununca hiçbir şey yapmaz) devre dışı bırakmak
 * için kullanır.
 */
export function canCallCustomer(phone: string | null): boolean {
  return phone !== null;
}

/** Adres `null` ise "Konum" düğmesi görünürde pasiftir — yukarıdakiyle aynı kural. */
export function canLocateCustomer(address: string | null): boolean {
  return address !== null;
}

/**
 * Müşteri listesi boş durumunun metni (Tasarım Uyumu K4). `null` = boş durum
 * yok (en az bir aktif müşteri var). Hiç kayıt yoksa "Henüz müşteri
 * eklenmedi."; kayıt var ama hepsi arşivliyse "Aktif müşteri yok.".
 */
export function emptyCustomersMessage(totalCount: number, activeCount: number): string | null {
  if (activeCount > 0) return null;
  return totalCount === 0 ? 'Henüz müşteri eklenmedi.' : 'Aktif müşteri yok.';
}
