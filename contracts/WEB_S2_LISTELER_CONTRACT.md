# Web S2: Bulut Verisi + Müşteri Listeleri (salt okunur) — Contract

**Tarih:** 2026-12-17 · **PM:** Opus · **Dev:** Sonnet
**Durum:** TASLAK. Sahibinin "devret" demesi bekleniyor.
**Kaynak:** vault `perde-app-faz2-tasarim.md` §9.1, §9.10 (Aşama 2 dilim 1: tablet müşteri/sipariş akışı web'de salt okunur). Önceki tur: `WEB_S1_ORTAK_KOD_CONTRACT.md` (bitti, 2026-12-17). Sonraki turlar: S3 sipariş detayı (çizim, ürünler, tutar) → S4 belgeler (PDF).

Dev push etmez, uzağa uygulamaz. Contract dışı bir şey gerekirse durur, PM'e döner.

---

## 0. Amaç ve sınır

Panelde firma kullanıcısı tabletteki müşterilerini **görür**: müşteri listesi, arama, "Bu ay" / tarih süzgeci, müşteri detayı (bilgiler + siparişler tablosu) ve Arşiv. Veri bulutun `sync_pull` fonksiyonundan gelir. Tablettekiyle aynı domain nesnelerine tabletin kodu (`shared/`) çevirir. Arama, süzme, rozet ve özet metni için ikinci bir gerçekleme yazılmaz.

- **Salt okunur:** yazma yok. Yeni müşteri, düzenleme, arşivleme, silme, sipariş açma yok.
- **Sipariş satırına tıklanmaz:** sipariş detayı S3'te gelir. Satır görünür, gezinme yok.
- **Bulut şemasına, Supabase'e ve tablete dokunulmaz** (tablette yalnız yeni test, §1b).
- **Görünürlük RLS'te kalır:** sipariş yalnız sorumlusuna görünür (`orders_select`). Tek kişilik dükkânda bu herkes demek. Çalışan dilimine kadar değişmez (vault §9.10). Bilinçli sınır, hata sayılmaz.

## 1. Ortak kod (`shared/`)

### 1a. `shared/sync/pulledState.ts`

```ts
export function stateFromPull(payload: PulledPayload): PersistedState
```

1. `fromCloud(payload)` ile buluttan gelen satırları yerel biçime çevir.
2. `deleted` satırları at.
3. `sort_index` sütunu olan tablolarda satırları ona göre **kararlı** sırala (eşitlikte gelen sıra korunur). Diğer tablolarda gelen sıra (`row_version`) korunur.
4. Sonucu `buildState`'e ver. `shop_settings` gelmezse `buildState`'in bugünkü varsayılanı geçerli.

Bu sıra, tableti sıfırdan kurup buluttan çeken cihazın gördüğü sırayla aynıdır (S1 §3, son madde).

Saf ve platformsuz olmalı (S1 §1a kuralları). Testleri tablette koşar:
- **Eşdeğerlik:** mevcut `loadAll` fixture'ı → her satır `toCloud` ile bulut biçimine çevrilir → `PulledPayload` kurulur → `stateFromPull(payload)` ile `loadAll(db)` sonucu `toEqual`.
- Silinmiş satır gelmez. Silinmiş ebeveynin canlı çocuğu, bugünkü `buildState` yetim kuralına uyar.
- Ters sırayla gelen `sort_index`'li satırlar doğru sıralanır, eşit `sort_index`'te gelen sıra korunur.
- `company_settings: null` → varsayılan ayar.

### 1b. Şema sürümü: `shared/sync/schemaVersion.ts`

`sync_pull` istemci sürümü ister (`p_client`, K5 kapısı). Panelin bir yerel veritabanı yok, ama bulut biçimini `shared/` eşlemesiyle okuyor. Bu yüzden sürümü de `shared/` verir:

- `export const CLOUD_SCHEMA_VERSION = <bugünkü CURRENT_SCHEMA_VERSION değeri>` (dev, `mobile/src/persistence/migrations.ts`'ten okur ve sayıyı yazar).
- Tablette test: `CURRENT_SCHEMA_VERSION === CLOUD_SCHEMA_VERSION`. Tablete migration eklenince bu test kırılır. Sabit, eşlemeyle aynı commit'te güncellenir.
- Tabletin `transport.ts`'i değişmez, `CURRENT_SCHEMA_VERSION` göndermeye devam eder.

## 2. Panel: veri katmanı

### 2a. `api.ts`

Supabase yalnız burada kullanılır (mevcut kural, `check:imports`).

- `api.companyData.pull(): Promise<PulledPayload>` → `rpc('sync_pull', { p_after: null, p_client: CLOUD_SCHEMA_VERSION })`. Her zaman tam indirme. İmleç tutulmaz (YAGNI: veri küçük; büyürse ayrı tur).
- Hata eşlemesi mevcut `classifyError` / `ApiError` düzeninde:
  - `SY426` / `update_required` → kendi kodu. Metni: "Panelin yeni sürümü yayında. Sayfayı yenileyin."
  - Diğer hatalar → mevcut genel metinler.
- Mock modu (`VITE_USE_MOCKS`): `lib/mocks/companyData.ts` örnek bir `PulledPayload` döner. İçerik: 3 müşteri (biri arşivli), 4 sipariş (biri bu ay, biri arşivli, biri kilitli), birkaç oda/pencere/katman. Adlar "Örnek …" ile başlar, telefonlar `0555 000 00 0x` biçiminde. Gerçek veri yazılmaz.

### 2b. `composables/useCompanyData.ts`

- vue-query: `queryKey: ['company-data']`, `queryFn: api.companyData.pull`, `select: stateFromPull`. Ekranlar `PersistedState` görür.
- `staleTime: 60_000`, pencereye dönünce yenile (vue-query varsayılanı). Elle "Yenile" düğmesi yok.
- Çıkışta (`auth` store'un mevcut çıkış akışı) bu sorgu temizlenir. Başka hesabın verisi ekranda kalamaz.

## 3. Panel: ekranlar

Tabletin akışı ve kuralları aynen geçerli, ama ekranlar web için kurulur: klavye + fare, panelin mevcut bileşenleri (`Card`, `Table`, `Input`, `Badge`, `QueryState`, `DataTable` uygunsa), template yerleşimi. Görsel kopya değil, yeni tasarım turu da değil. Yerleşim ve tema template bileşenlerinde kalır, ekranlara dağılmaz. **360 px genişlikte bozulmamalı** (W3b'den beri panel kuralı).

### 3a. Menü ve rotalar

- `nav.ts`'te yeni grup **"Kayıtlar"**: "Müşteriler" (`/customers`, `quickLink`) ve "Arşiv" (`/archive`). İkisi de `companyOnly`. Grup "Genel"in hemen altında.
- Rotalar: `customers`, `customer` (`/customers/:id`, `navName: 'customers'`, breadcrumb'da müşteri adı), `archive`. Hepsi `requiresAuth` + `companyOnly`.
- Bilinmeyen ya da görünmeyen `:id` → "Müşteri bulunamadı." + Müşteriler'e dönüş bağlantısı.
- Metinler `locales/tr.json`'da, Türkçe karakterli. `shared/`'ın ürettiği metinler (boş liste mesajı, rozet, sipariş özeti, tarih etiketi) olduğu gibi kullanılır.

### 3b. Müşteriler (`/customers`)

- Arama kutusu ("Ad, telefon, sipariş no, oda veya kumaş ara"), "Tümü" / "Bu ay" seçimi, tarih aralığı. Tarih aralığı için iki `<input type="date">` yeterli, aralık `normalizeDateRange` ile düzeltilir. Yeni paket eklenmez.
- Sonuç `searchArchive({ customers, orders, fabricLabels, query, range, view })` ile alınır. `fabricLabels` = `buildFabricLabelMap(fabrics)`. Arama bellekte: debounce yok, sorgu `computed`'da. Isıtma (`warmArchiveSearch`) yok, tabletteki gibi büyük veride yavaşlarsa ayrı tur.
- `showCustomers` → müşteri kartları ızgarası. Kartta baş harfler (`initialsFromName`), ad, telefon, son sipariş tarihi ve sipariş sayısı (`orderStatsByCustomer`, aktif siparişlerden). Kart tıklanınca müşteri detayı açılır.
- `showOrders` → "Siparişler · n" tablosu: no, müşteri, tarih, durum rozeti. Tablet `OrderResultRow` ile aynı sütunlar. Tıklanmaz (§0).
- Boş durumlar `emptyCustomersMessage` ve "Bu aramayla eşleşen kayıt yok." ile tabletteki koşullarda gösterilir.
- Yükleniyor / hata durumları `QueryState` ile.

### 3c. Müşteri detayı (`/customers/:id`)

- Bilgi kartı: ad, telefon, adres, not alanları tabletteki gibi.
  - "Ara": `phoneCallUrl`, `<a href>`, yalnız `canCallCustomer` ise.
  - "Konum": `addressMapUrl`, yeni sekmede, yalnız `canLocateCustomer` ise.
  - Düzenle/Arşivle menüsü yok.
- Siparişler tablosu: sipariş no (`formatOrderNumber`), tarih (`formatOrderDate`), oda sayısı, özet (`orderSummary`), durum rozeti (`orderBadge`; tonlar panelin `Badge` varyantlarına eşlenir). Üstte "Siparişler · n" ve "Son sipariş <tarih>" (`mostRecentOrderDate`). Tablet `CustomerDetailScreen`'deki süzme aynen (`activeOrders`). Satır tıklanmaz.
- Arşivli müşteri de açılır, üstte "Arşivde" etiketi görünür.

### 3d. Arşiv (`/archive`)

Tablet `ArchiveScreen` ile aynı veri: `searchArchive(..., view: 'archived')`, aynı arama kutusu ve tarih aralığı. "Tümü / Bu ay" seçimi yok. Kartlar ve sipariş satırları §3b gibi. "Arşivden Çıkar" ve silme yok.

## 4. Doğrulama (dev)

1. `mobile/`: `npx tsc --noEmit` temiz, `npx jest` tamamı geçer, yeni testler (§1a, §1b) dahil.
2. `panel/`: `npm run build` ve `npm run lint` temiz.
3. Mock modunda (`VITE_USE_MOCKS=true npm run dev`) üç ekran açılır. Arama, Bu ay, tarih aralığı, arşiv ve boş arama çalışır. 1280 px ve 360 px genişlikte bakılır.
4. Gerçek Supabase'e dev bağlanmaz. Canlı denetim PM'in işi (§7).

## 5. Kapsam dışı

- Sipariş detayı, çizim, ürünler, tutar (S3). PDF (S4).
- Her türlü yazma, düzenleme kilidi (düzenlenebilir dilim).
- Artımlı çekme / imleç, önbellek kalıcılığı.
- Katalog ve Ayarlar ekranlarının web hâli.
- Çalışan görünürlüğü, sorumlu değiştirme.
- Sistem yöneticisinin firma içeriğini görmesi (vault §9.3: varsayılan gizli).

## 6. Alt görevler (her biri ayrı commit)

- **S2a** — `shared/sync/pulledState.ts` + `schemaVersion.ts` + tablette testleri (§1).
- **S2b** — panel veri katmanı: `api.companyData`, hata eşlemesi, mock verisi, `useCompanyData`, çıkışta temizlik (§2).
- **S2c** — menü, rotalar, Müşteriler + müşteri detayı + Arşiv ekranları (§3), §4'ün tamamı.

Her alt görevden sonra ilgili `tsc` / `jest` / `build` temiz olmalı.

## 7. PM doğrulaması

- Diff denetimi: `shared/` kuralları, Supabase yalnız `api.ts`'te, ekranlarda arama/süzme mantığı yok (hepsi `shared/` çağrısı).
- Canlı (yerel `npm run dev`, gerçek Supabase, sahibinin hesabıyla; parolayı sahibi girer):
  - "S1 Test" müşterisi görünür (05551112233, 09.12.2026, 1 sipariş). Detayda Kayseri, "#1 · 09.12.2026 · 1 · Tül · 1 pencere · Tamamlandı" satırı. Tablet ekranıyla aynı.
  - Arama: "S1", "5551112", "Kayseri" ve olmayan bir kelime denenir. "Bu ay" ve tarih aralığı da denenir. Sonuç tabletle aynı.
  - Arşiv: bulutta arşivli kayıt varsa görünür.
  - Çıkış → başka hesapla giriş (Demo firması, sahibi girer) → önceki firmanın verisi görünmez.
  - 360 px genişlikte üç ekran.
- Push ve Cloudflare yayını: doğrulama geçince PM yapar.

## 8. Sahibine sorular (devretmeden önce)

1. Sipariş satırları S2'de tıklanmaz, detay S3'te gelir. Uygun mu?
2. Arşiv ekranı S2'de mi olsun (önerim: evet, aynı arama koduyla küçük bir iş), yoksa sonraya mı kalsın?
3. Menü grubunun adı "Kayıtlar" olsun mu, başka bir ad mı?
