# Fiyat Contract — Kumaş kataloğu, pile ayarı, ürün satırında miktar × fiyat, güneşlik

> **Açıldı:** 2026-10-10 · **Statü:** AKTİF (Tur P1 sırada)
> **Kaynak sırası (çelişkide üstteki kazanır):**
> 1. Bu contract
> 2. İsterler §5 (veri modeli), §7.2 (2026-10-10 değişikliği), F1-6
> 3. `design/dc/Perde Olcu Ekrani.dc.html` "Perde Ekle" varyantı (`productOpen`: bölüm 2 Kumaş Kataloğu, bölüm 4 Miktar ve Fiyat)
> 4. `design/dc/Perde Cikti Ekranlari.dc.html` `catalog` ve `settings` ekranları
> 5. Yürürlükteki contract'lar: `FAZ0_CONTRACT.md`, `SIPARIS_AKISI_CONTRACT.md`, `archive/OLCU_MODELI_V2_CONTRACT.md`, `archive/KALICILIK_SQLITE_CONTRACT.md`, `archive/YEDEKLEME_CONTRACT.md`
>
> Dev session bu belgeyi tek doğruluk kaynağı kabul eder. Burada yazmayan bir
> karar gerekiyorsa **durur, PM'e döner**, kendisi seçmez.

---

## 1. Bu iş ne, ne değil

Perdecinin kağıttaki satırı uygulamaya geliyor:

> `O.O. TÜL – TAÇ GOLD V2 – 9,70 mt × 670 = 6.499 TL`
> oda · ürün tipi · marka–model–renk · miktar × birim fiyat = tutar

| İçerik | Dayanak |
|---|---|
| Kumaş Kataloğu ekranı (F1-6), sol menüde | isterler F1-6, sahibi kararı 10-10 |
| Ayarlar ekranı: yalnız **Pile Türleri ve Kumaş Payı** kartı | sahibi kararı 10-10 |
| Ürün satırında kumaş seçimi, pile seçimi, **önerilen miktar**, birim fiyat, tutar | isterler §7.2 (10-10), perdecinin notu |
| **Güneşlik** yeni ürün tipi | sahibi kararı + perdeci teyidi 10-10 |

**Kapsam dışı (bu contract'ta YOK):** Sipariş Özeti (F1-7: liste toplamı,
iskonto, anlaşılan tutar, kapora, kalan), korniş/aksesuar kalemi
(`siparis_kalemi`), katalogda toplu seçim ve "% zam", firma bilgisi /
personel / sözleşme / logo kartları, PDF, sipariş kilidi, sipariş toplamı.
Ayrı turda gelir; şimdiden yer tutucu, boş kart, pasif düğme çizilmez.

---

## 2. Kararlar: KİLİTLİ

**F1. Fiyat = miktar × birim fiyat.** Başka formül yok. İskonto, KDV, yuvarlama yok.

**F2. Önerilen miktar (sahibi onayı 10-10, CLAUDE.md kural 4):**

| Ürün | Birim | Önerilen miktar |
|---|---|---|
| tül, fon | `mt` | (genişlik × pile katsayısı + pay) / 100 |
| güneşlik | `mt` | (genişlik × 1 + pay) / 100. Güneşlik pilesizdir, pile seçimi YOK |
| stor, jaluzi, plise | `m2` | genişlik × yükseklik / 10000 |

- "genişlik": tülde ve güneşlikte `effectiveWidth` (girilmişse kendi genişliği, yoksa pencere toplamı); fonda ve mekanikte katmanın kendi `width`'i.
- pay ve katsayı **santim** üstünden hesaplanır, sonuç metre. Ara yuvarlama yok.
- Girdilerden biri `null` ise (genişlik yok, pile seçilmemiş, pay girilmemiş, mekanikte yükseklik yok) önerilen miktar **`null`**. `0` ya da varsayılan sayı yerine geçmez.
- **Yuvarlama kuralı yok.** Gösterimde 2 ondalık (`9,71 mt`, `10,50 m²`). Kağıttaki 9,70 / 7,40 farkını usta elle düzeltir (F4).
- Minimum m², fire, kanat başına ek pay gibi kurallar **uydurulmaz**.

**F3. Uygulama hazır sayı getirmez.** Pile türleri listesi boş başlar, pay
`null` başlar. Sitelerdeki (dnzhome, ahiloji) katsayılar varsayılan olarak
GİRİLMEZ. Perdeci Ayarlar'da kendisi girer.

**F4. Miktar katmanda saklanır, iki modu var** (`quantity_manual`):
- **Otomatik (`0`):** store, katmanın girdisi değiştiğinde (genişlik, yükseklik, pile, tür) `quantity`'yi önerilen miktarla yeniden yazar. Önerilen `null` ise `quantity` de `null`.
- **Elle (`1`):** usta miktara yazdığında. Girdiler değişse de `quantity` dokunulmaz. Ekranda "önerilen" etiketi görünmez; "Önerilene dön" ile otomatiğe geçer.
- **Ayar değişikliği geriye işlemez:** pay ya da katsayı değişince mevcut katmanlar yeniden hesaplanmaz. Katmanın kendi girdisi sonradan değişirse o anki ayarla hesaplanır. *Gerekçe:* eski siparişin rakamı ayar değişti diye sessizce değişmesin.

**F5. Birim fiyat katmana kopyalanır.** Kumaş seçilince katalogdaki birim
fiyat `unit_price`'a yazılır; usta değiştirebilir. Katalogda fiyat değişince
mevcut katmanlar **değişmez** (F4 ile aynı gerekçe). Kumaş adı (marka–model–renk)
kopyalanmaz, referansla okunur: katalogda ad düzeltmesi bütün siparişlere yansır (yazım düzeltmesi bunun için).

**F6. Birim ürün tipinden türer, saklanmaz:** tül/fon/güneşlik `mt`, stor/jaluzi/plise `m2`. Katalog kaydının kendi birimi var (`mt` | `m2` | `adet`, `adet` korniş/aksesuar turu için). Kumaş seçicisi yalnız **ürünün birimiyle eşleşen** kayıtları listeler.

**F7. Silme yok, arşiv var** (Kalıcılık kararı: silme ≠ arşiv). Kumaş ve pile türü
siparişte kullanılmış olabilir; "Sil" arşive alır (`archived_at`). Arşivli kayıt
seçicide ve katalog listesinde görünmez, ama onu kullanan katman adını göstermeye devam eder.

**F8. Güneşlik (sahibi kararı 10-10: "tül gibi, birden çok"):**
- `ProductType`'a `guneslik` (ASCII). Etiket "Güneşlik". Seçici sırası: **Tül · Fon · Güneşlik · Stor · Jaluzi · Plise**.
- Tül gibi bütün pencere genişliğinde çizilir. Ölçüsü **isteğe bağlı** (tül gibi nötr, kehribar değil, eksik ölçü sayımına girmez). Genişlik boşsa pencere toplamı.
- Tülden farkı: **bir pencerede birden çok güneşlik olabilir.** Panel etiketleri birden fazlaysa "Güneşlik 1", "Güneşlik 2" (mekaniklerin numaralama yolu); tekse "Güneşlik".
- Rozet rengi: tasarımda yok; jaluzideki gibi nötr çift (`bg-surface-alt text-text-secondary`).

**F9. Pile türü = ad + katsayı.** Ad serbest metin (perdecinin kendi adı: "3'lü", "Amerikan", "S pile"…), katsayı ondalık (`parseNum`, virgül). Katsayı > 0 zorunlu, ad boş olamaz. Aynı ad iki kez olabilir mi: olamaz (Türkçe büyük/küçük harf duyarsız karşılaştırma). Sıra ekleme sırası.

**F10. Pay** tek ayar: `fabric_allowance_cm`, santim, `≥ 0`, `null` = girilmedi. Bütün kumaş ürünlerine aynı pay.

**F11. Para gösterimi:** `formatMoney(n)`: binlik nokta, tam sayıysa ondalıksız
(`6.499 TL`), değilse 2 ondalık virgüllü (`6.498,70 TL`). Tutar ekranda
kuruşa yuvarlanır, saklanmaz (her zaman `quantity × unit_price`'tan türer).

**F12. Navigasyon:** sol menü bir route grubunun layout'una taşınır, Müşteriler · Kumaş Kataloğu · Ayarlar aynı kabuğun içinde gezilir, rail unmount olmaz (§5a).

---

## 3. Şema: migration v3

Yayınlanmış migration düzenlenmez; v3 yeni eleman olarak eklenir (`MIGRATIONS[2]`).

```sql
CREATE TABLE fabrics (
  id               TEXT PRIMARY KEY NOT NULL,
  firm_id          TEXT,
  brand            TEXT NOT NULL,
  model            TEXT NOT NULL,
  color            TEXT,
  unit             TEXT NOT NULL CHECK (unit IN ('mt', 'm2', 'adet')),
  unit_price       REAL,
  price_updated_at TEXT,
  last_used_at     TEXT,
  created_at       TEXT NOT NULL,
  archived_at      TEXT,
  updated_at       TEXT NOT NULL,
  deleted          INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1))
);

CREATE TABLE pleat_types (
  id          TEXT PRIMARY KEY NOT NULL,
  firm_id     TEXT,
  sort_index  INTEGER NOT NULL,
  name        TEXT NOT NULL,
  ratio       REAL NOT NULL CHECK (ratio > 0),
  archived_at TEXT,
  updated_at  TEXT NOT NULL,
  deleted     INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1))
);

-- Tek satır, id = 'shop'.
CREATE TABLE shop_settings (
  id                  TEXT PRIMARY KEY NOT NULL,
  firm_id             TEXT,
  fabric_allowance_cm REAL CHECK (fabric_allowance_cm >= 0),
  updated_at          TEXT NOT NULL,
  deleted             INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0, 1))
);
```

**`product_layers` yeniden kurulur** (SQLite `CHECK`'i `ALTER` ile değiştiremez):
yeni tablo oluştur → eski satırları kopyala → eskiyi düşür → yeniyi yeniden adlandır → index'i yeniden kur. `product_layers`'a başka tablo referans vermiyor, `foreign_keys` açık kalabilir. Yeni tablo:

- `type` CHECK: `('tul', 'fon', 'guneslik', 'stor', 'jaluzi', 'plise')`
- yeni kolonlar (hepsi nullable, eski satırlarda `NULL`/`0`):
  - `fabric_id TEXT REFERENCES fabrics(id)`
  - `pleat_type_id TEXT REFERENCES pleat_types(id)`
  - `quantity REAL`
  - `quantity_manual INTEGER NOT NULL DEFAULT 0 CHECK (quantity_manual IN (0, 1))`
  - `unit_price REAL`
- eski kolonlar ve sırası aynen.

Migration v3, v1 → v3 ve v2 → v3 yollarında test edilir; eski satırların
bütün kolonları (`note`, `segment_id`, `has_rustik`…) korunmalı.

**Yedek:** `fabrics`, `pleat_types`, `shop_settings` `TableName`'e girer, böylece
yedek ve geri yüklemeye otomatik dahil olur. `COPY_ORDER`: `fabrics` ve
`pleat_types` `product_layers`'tan **önce** (FK). v2 yedeği geri yüklenince
`inspectBackup` adayı zaten migrate ediyor (v3'e çıkar, yeni tablolar boş gelir); bunun testi yazılır.

---

## 4. Domain ve store

### 4a. Tipler (`src/domain/types.ts`)

```ts
export type ProductType = 'tul' | 'fon' | 'guneslik' | 'stor' | 'jaluzi' | 'plise';
export type QuantityUnit = 'mt' | 'm2';            // ürün birimi
export type FabricUnit = 'mt' | 'm2' | 'adet';     // katalog birimi

/** Her ürün katmanının fiyat alanları. Hepsi null doğar, quantityManual false. */
export interface Pricing {
  fabricId: string | null;
  pleatTypeId: string | null;   // yalnız tül ve fonda anlamlı; diğerlerinde hep null
  quantity: number | null;      // metre ya da m²
  quantityManual: boolean;
  unitPrice: number | null;     // TL
}

export interface GuneslikLayer { id; type: 'guneslik'; width: Measurement; height: Measurement; note: string | null; }
```

`TulLayer`, `FonLayer`, `GuneslikLayer`, `MechanicalLayer` hepsi `pricing: Pricing` alanı alır.
`ProductLayer = TulLayer | FonLayer | GuneslikLayer | MechanicalLayer`.

Katalog tipleri `src/domain/catalog.ts`'te: `Fabric`, `PleatType`, `ShopSettings`.

### 4b. Saf fonksiyonlar (`src/domain/pricing.ts`), hepsi testli

- `quantityUnit(type): QuantityUnit`
- `suggestedQuantity(layer, window, pleatTypes, settings): number | null` (F2)
- `lineTotal(pricing): number | null`: ikisinden biri `null` ise `null`
- `formatQuantity(n | null, unit)`: `"9,71 mt"`, `"10,50 m²"`, `null` → `"—"`
- `formatMoney(n)` (F11)
- `guneslikEffectiveWidth` ya da tülünkü genelleştirilir (`effectiveWidth`, tül + güneşlik); kopyası yazılmaz.

`src/domain/catalog.ts`:
- `searchFabrics(fabrics, query, unit?)`: marka/model/renk içinde, Türkçe büyük/küçük harf duyarsız (`toLocaleLowerCase('tr')`; "İ"/"ı" testi), arşivliler hariç
- `recentFabrics(fabrics, unit, limit = 6)`: `lastUsedAt` azalan
- `fabricLabel(fabric)`: `"Taç – Gold – V2"`, renk yoksa `"Taç – Gold"`
- `brandsOf(fabrics)`: tekil markalar, alfabetik (tr)
- `validatePleatType(name, ratioInput, existing)`: F9

### 4c. Store

- **`catalogStore`** (yeni): `fabrics`, `pleatTypes`, `settings`. Eylemler: `addFabric`, `updateFabric` (fiyat değişince `priceUpdatedAt`), `archiveFabric`, `markFabricUsed`, `addPleatType`, `updatePleatType`, `archivePleatType`, `setFabricAllowance`.
- **measurement store** (`productActions.ts`): `addGuneslik(windowId)`, `setLayerFabric(windowId, layerId, fabricId)` (birim fiyatı kopyalar, `markFabricUsed`), `setLayerPleat`, `setLayerQuantity(value)` (elle moda geçer), `resetLayerQuantity` (otomatiğe döner, yeniden hesaplar), `setLayerUnitPrice`. Genişlik/yükseklik değiştiren mevcut eylemler, otomatik moddaki katmanın `quantity`'sini yeniden hesaplar (F4). Bu eylemler geri al/ileri al geçmişine girer (mevcut ürün eylemleri gibi).
- Kalıcılık: **tek yazım yolu store farkı** kuralı aynen. `catalogStore` persister'a üçüncü store olarak bağlanır; `loadAll` ve `reloadFromDb` (geri yüklemeden sonra) onu da hydrate eder.
- Store hesaplama için ayarı okur ama ayar değişince katmanlara dokunmaz (F4 son madde).

---

## 5. Ekranlar

### 5a. Kabuk ve sol menü

- `app/customers/_layout.tsx`'teki kabuk bir route grubuna taşınır: `app/(shell)/_layout.tsx` (`CustomersShell` → adı `AppShell` olur, rail `AppRail`). Altında `customers/`, `catalog/`, `settings/`. **URL'ler değişmez** (`/customers`, `/customers/[id]`, yeni `/catalog`, `/settings`). Ölçü ekranı (`/orders/[id]/measurement`) kabuğun dışında kalır.
- Rail öğeleri sırası: **Müşteriler · Kumaş Kataloğu · Ayarlar**, sonra mevcut Yedekleme satırı yerinde. Aktif öğe bugünkü "Müşteriler" görünümü (teal zemin), diğerleri rail'in mevcut pasif stili. Aktiflik `usePathname` ile.
- Rail'deki "Müşteriler" açıklama yorumu ("tek gezinme öğesi") güncellenir.

### 5b. Kumaş Kataloğu (`/catalog`), tasarım: Çıktı Ekranları `catalog`

- Üst şerit başlık "Kumaş Kataloğu", alt metin `"N kumaş · M marka"` (arşivliler hariç).
- Arama kutusu "Marka, model veya renk ara" + sağda **"+ Yeni Kumaş"**.
- Marka çipleri: "Tümü" + `brandsOf`. Yatay kaydırılır.
- Tablo sütunları: Marka · Model · Renk · Birim (rozet: tasarımın `unitBadge` renkleri) · Birim Fiyat · Güncelleme (`priceUpdatedAt`, `GG.AA.YYYY`). Tasarımdaki **seçim kutusu sütunu ve "% zam" şeridi YOK** (kapsam dışı).
- Satıra dokununca düzenleme formu. Sıra: marka, model, renk (tr alfabetik).
- Boş durum: "Henüz kumaş eklenmedi." Aramada sonuç yoksa "Eşleşen kumaş bulunamadı." (müşteri listesindeki konumlar ve stil).
- **Form** (yeni/düzenle, `NewCustomerBox`'ın modal kalıbı): Marka*, Model*, Renk, Birim (üç çip: mt · m² · adet), Birim Fiyat (TL, `parseNum`, boş olabilir). Düzenlemede altta **"Kataloğdan Kaldır"** → onay → arşiv (F7). Yıldızlılar boşken Kaydet pasif.
- Dar ekran: tablo sütunları oranla küçülür; Renk ve Güncelleme taşarsa kısaltılır (`numberOfLines={1}`), yatay sayfa kaydırması yok.

### 5c. Ayarlar (`/settings`), tasarım: Çıktı Ekranları `settings` kart stili

Tek kart: **"Pile Türleri"**
- Satır: ad · `×3` (katsayı, Semi Condensed rakam) · ⋮ (Düzenle / Kaldır). Satır stili tasarımdaki personel satırı.
- Altta **"+ Pile Türü Ekle"** (tasarımdaki "+ Personel Ekle" düğmesi).
- Ekle/düzenle: küçük form, Ad + Katsayı. Hata metinleri: "Pile adı boş olamaz.", "Katsayı sıfırdan büyük olmalı.", "Bu adla bir pile türü zaten var."
- Liste boşken: "Henüz pile türü eklenmedi. Tül ve fonda önerilen miktar için gerekli."

İkinci kart: **"Kumaş Payı"**
- Tek alan: "Kesimde eklenen pay" · değer · `cm`. Dokununca mevcut `NumericKeypad` (cm). Boşken "—" ve alt metin "Girilmezse kumaşta önerilen miktar hesaplanmaz."
- Alt metin (her zaman): "Önerilen miktar = genişlik × pile katsayısı + pay. Usta siparişte düzeltebilir."

Firma / personel / sözleşme kartları **çizilmez**.

### 5d. Ölçü ekranı: güneşlik

- `ProductPicker`'a "Güneşlik" (F8 sırası). Pencere başına sınır yok.
- Tuvalde tül gibi çizilir (tülün çizim yolu, `productLayerGeometry`'deki tül yerleşimi genelleştirilir). Birden çok güneşlik ve tül aynı pencerede ise etiketler üst üste binmez; binerse dev **durur, PM'e döner** (yeni çizim kararı gerekir).
- Panelde satır: tülün satırı gibi (ölçü çipleri nötr). Rüstik yok.
- `missing.ts`: güneşlik eksik ölçü sayımına girmez (tül gibi). `order.ts`'deki tip sırası güncellenir.

### 5e. Ölçü ekranı: ürün satırında fiyat

**Satırın altına tek "fiyat satırı"** (`ProductRow` içinde, ölçü çiplerinin altında):
- Kumaş seçilmemişse: **"Kumaş ve fiyat"** düğmesi (satır içi, ikincil stil).
- Seçilmişse iki satır metin:
  `Taç – Gold – V2` (kumaş adı, tek satır, kısaltılır)
  `9,71 mt × 670 = 6.505,70 TL` (rakamlar Semi Condensed; eksik parça `—`; pile seçiliyse başta `3'lü · `)
- Satıra dokununca **"Kumaş ve Fiyat" penceresi** açılır.

**"Kumaş ve Fiyat" penceresi** (tasarım: "Perde Ekle" modalı; bölüm 1 Ürün Tipi ve bölüm 3 Konum **yok**, Ölçü Modeli v2 bunları kaldırdı):
- Başlık: `"<satır etiketi> · <oda adı> · Pencere N"`, sağda kapat.
- **Sol, "1 · Kumaş Kataloğu":** arama kutusu, "Son Kullanılanlar" kartları (`recentFabrics`, marka / model / fiyat), altında Marka · Model · Renk/Varyant üç sütun (tasarımdaki gibi). Yalnız ürün birimine uyan kayıtlar (F6). Altta **"+ Yeni Kumaş"** (5b formu; kaydedince seçili gelir). Katalog boşsa: "Katalogda bu birimde kumaş yok." + aynı düğme.
- **Sağ:**
  - **"2 · Pile"** (yalnız tül ve fon): pile türleri çip ızgarası (tasarımdaki Birim çiplerinin stili). Pile türü yoksa: "Ayarlar'da pile türü yok." metni, düğme yok.
  - **"3 · Miktar ve Fiyat":** Miktar kutusu (tasarım: 56 yükseklik, 30 Semi Condensed rakam, sağda "önerilen" etiketi yalnız otomatik modda). Alt metin otomatik modda "Pencere ölçüsünden hesaplandı · üstüne yazabilirsin"; önerilen `null` ise nedeni: "Genişlik girilmemiş" / "Pile seçilmemiş" / "Ayarlar'da pay girilmemiş" / "Yükseklik girilmemiş" (ilk eksik olan). Elle modda **"Önerilene dön"** bağlantısı. Birim çipleri tasarımda seçilebilir, bizde **seçilemez** (F6): birim metin olarak kutunun içinde. Birim Fiyat kutusu (TL).
- Miktar ve birim fiyat girişi mevcut `NumericKeypad` ile; cm/mt geçişi bu alanlarda **gösterilmez** (düz ondalık). Gerekirse keypad'e "birimsiz mod" prop'u eklenir; ayrı keypad yazılmaz.
- Alt şerit: solda özet `"9,71 mt × 670 TL = 6.505,70 TL"`, sağda **"Tamam"**. Değişiklikler anında store'a yazılır (Vazgeç yok; geri al zaten var). Bu, tasarımdaki "Vazgeç / Pencereye Ekle"den bilinçli sapma: ürün artık seçicide ekleniyor, pencere kumaşı sonradan bağlıyor.
- Modal boyutu oranla: ekranın en çok %85 genişliği / %90 yüksekliği; dar ekranda sağ sütun altına iner.

---

## 6. Testler (zorunlu)

1. Migration v1 → v3 ve v2 → v3: eski `product_layers` satırları bütün kolonlarıyla korunur, yeni kolonlar `NULL`/`0`; `guneslik` satırı yazılabilir; geçersiz tip reddedilir.
2. Yedek: v3 veritabanında kumaş + pile + ayar + fiyatlı katman → yedek → geri yükle → aynısı. v2 yedeği v3 uygulamaya geri yüklenir (yeni tablolar boş).
3. `suggestedQuantity`: perdecinin kağıdından örnekler, pay 20 ile: tül 317 × 3 → 9,71 · tül 246 × 3 → 7,58 · güneşlik 250 → 2,70 · güneşlik 350 → 3,70 · stor 120 × 150 → 1,80 m². Her `null` girdisi için `null`. Pay `0` geçerli (null değil).
4. F4: otomatik modda genişlik değişince miktar değişir; elle modda değişmez; "önerilene dön" hesaplar; ayar değişimi mevcut katmana dokunmaz; geri al/ileri al fiyat eylemlerini kapsar.
5. F5: kumaş seçimi fiyatı kopyalar; katalog fiyatı değişince katman değişmez; `lastUsedAt` güncellenir.
6. `searchFabrics` (Türkçe harf: "İpek"/"ipek", "Işık"/"ışık"), `recentFabrics`, `validatePleatType`, `formatMoney` (6499 → "6.499 TL", 6498.7 → "6.498,70 TL", 110669 → "110.669 TL"), `formatQuantity`.
7. Güneşlik: birden çok eklenir, etiket numaralanır, eksik sayımına girmez, tülle aynı pencerede durur.
8. Arşiv: arşivli kumaş seçicide yok, kullanan katman adını gösterir.

---

## 7. Turlar

Her turda: `npx tsc --noEmit` temiz · `npx jest` tamamı geçiyor · emülatörde denendi. **Dev push etmez, tablete dokunmaz.**

### Tur P1: Veri katmanı (UI yok)
§3 migration v3 · §4a tipler · §4b saf fonksiyonlar · §4c store eylemleri + persister/loadAll/reloadFromDb · güneşlik domain (picker/çizim P3'te) · §6 testleri 1–8'in UI dışı kısımları.
Emülatör: mevcut verili v2 veritabanı v3'e açılır, müşteriler ve ölçüler yerinde.

### Tur P2: Kabuk, katalog, ayarlar
§5a route grubu + rail · §5b Kumaş Kataloğu + form · §5c Ayarlar.
Emülatör: üç menü arasında gezinme (rail kıpırdamaz), müşteri detayına giriş-çıkış bozulmadı, kumaş ekle/düzenle/kaldır, pile ekle/düzenle/kaldır, pay gir. Uygulamayı kapat-aç: hepsi yerinde.

### Tur P3: Ölçü ekranı
§5d güneşlik · §5e fiyat satırı + "Kumaş ve Fiyat" penceresi.
Emülatör: tül + pile + kumaş → önerilen miktar ve tutar doğru; miktarı elle değiştir, genişliği değiştir → miktar sabit; "Önerilene dön"; güneşlik ×2.

### Tur P3c: Miktarın formülü (sahibi isteği, 2026-10-12)

**Neden:** sahibi kağıttaki satırları uygulamaya girip perdecinin sonucunu aynen buldu, ama miktardaki 20 cm'nin nereden geldiğini (Ayarlar'daki pay) bir an hatırlamadı. "Pencere ölçüsünden hesaplandı" cümlesi hesabın girdilerini göstermiyor. Usta da aynı soruyu sorar.

**C1. Formül metni: yeni saf fonksiyon** (`src/domain/pricing.ts`, testli):

```ts
quantityFormula(layer, win, pleatTypes, settings): string | null
```

`suggestedQuantity` ile AYNI girdilerden kurulur; önerilen `null` ise `null`. Biçim:

| Ürün | Metin |
|---|---|
| tül, fon | `317 cm × 3 (3'lü) + 20 cm pay = 9,71 mt` |
| güneşlik | `370 cm + 20 cm pay = 3,90 mt` (×1 yazılmaz, pile yok) |
| stor, jaluzi, plise | `120 × 150 cm = 1,80 m²` |

- Genişlik, yükseklik ve pay `formatMeasurement` ile (virgüllü, gereksiz sıfır yok: `317`, `317,5`); katsayı aynı kuralla (`3`, `3,2`, `2,5`). Pile adı parantezde, katsayının hemen arkasında. Sonuç `formatQuantity` ile.
- Pay `0` ise yine yazılır: `+ 0 cm pay`. (Gizlemek "pay yok" ile "pay 0" arasındaki farkı siler.)
- Genişlik tülde ve güneşlikte `effectiveWidth` (F2): pencere toplamından geliyorsa yine tek sayı yazılır, parçalar açılmaz.

**C2. Miktar kutusunun alt metni** (`quantityBoxState` genişler, testli). "Pencere ölçüsünden hesaplandı · üstüne yazabilirsin" cümlesi KALKAR:

| Durum | Alt metin | "önerilen" etiketi | "Önerilene dön" |
|---|---|---|---|
| otomatik, önerilen = kayıtlı miktar | formül (C1) | var | yok |
| otomatik, önerilen `null` | bugünkü neden metni ("Pile seçilmemiş" …) | yok | yok |
| otomatik, önerilen ≠ kayıtlı miktar | `Ayarlar değişmiş · şimdiki ayarla: <formül>` | **yok** | **var** |
| elle, önerilen var | `Önerilen: <formül>` | yok | var |
| elle, önerilen `null` | `Önerilen hesaplanamıyor · <neden metni>` | yok | var |

- **Üçüncü satır neden var:** F4 gereği pay ya da katsayı değişince otomatik katman yeniden hesaplanmaz. Formül bugünkü ayardan kurulursa kayıtlı 9,71'in altına `+ 30 cm pay = 9,81` yazıp yalan söyler. Bu durumda formül yalnız "şimdiki ayar" olarak gösterilir, kayıtlı miktar değişmez (F4 bozulmaz), usta isterse "Önerilene dön" ile alır.
- Karşılaştırma: `Math.abs(önerilen − kayıtlı) < 1e-9` (aynı hesaptan gelir, SQLite REAL gidiş-dönüşü kayıpsız; yine de doğrudan `===` yazılmaz).
- "Önerilene dön" otomatik modda da aynı eylem: `resetLayerQuantity` (otomatiğe yazar, yeniden hesaplar). Yeni eylem yazılmaz.
- Alt metin en çok 2 satır, sığmazsa kısaltılır; pencere yüksekliği büyümez.

**C3. Ürün satırına formül KONMAZ.** `3'lü · 9,71 mt × 670 = 6.505,70 TL` olduğu gibi kalır (dar panelde zaten sınırda).

**C4. Denetim bulgusu (Kural 7/8):** `PricingModal.tsx`'teki kaynaksız sayılar: "Son Kullanılanlar" kart genişliği `boxWidth * 0.17`, kart yüksekliği `TOUCH.rowMax + 22`, dar ekranda sütun yüksekliği `screenHeight * 0.3`. Değer `design/dc/Perde Olcu Ekrani.dc.html` "Perde Ekle" modalından ORAN olarak alınır, `theme/layout.ts`'e adlı sabit + kaynak yorumu olarak taşınır. Tasarımda karşılığı yoksa dev değer uydurmaz: durur, bu bölüme yazar, PM'e döner.

**Testler:** C1 için üç ürün tipi + pay `0` + ondalıklı katsayı + `null` girdiler; C2 tablosunun beş satırı (üçüncü satır: katman pay 20 ile otomatik hesaplanmış, ayar 30 → metin "Ayarlar değişmiş", kayıtlı miktar 9,71 kalır, reset sonrası 9,81).

**Emülatör:** pay 20 ile 317 cm tül + 3'lü → alt metin `317 cm × 3 (3'lü) + 20 cm pay = 9,71 mt`. Miktarı 9,70 yap → `Önerilen: …` + "Önerilene dön". Önerilene dön → Ayarlar'da payı 30 yap → pencereye dön → "Ayarlar değişmiş · şimdiki ayarla: … = 9,81 mt", satırda hâlâ 9,71 → "Önerilene dön" → 9,81. Payı 20'ye geri al. Güneşlik ve stor formülü birer kez.

---

## 8. PM cihaz doğrulaması (P3c sonrası, SM-X210, release APK)

1. Güncelleme kurulumu: mevcut verili tablete yeni APK (kaldırmadan). Müşteriler, ölçüler, notlar yerinde; yeni menüler görünür.
2. Ayarlar: pile türleri "3'lü ×3", "Pilesiz ×1" ve pay 20 girilir. Kapat-aç sonrası yerinde.
3. Katalog: 3 kumaş (biri `m²`). Arama Türkçe harfle; marka çipi süzer.
4. Kağıttan satır: 317 cm tül, "3'lü", Taç Gold V2 670 TL → `9,71 mt × 670 = 6.505,70 TL`. Miktar kutusunun altında `317 cm × 3 (3'lü) + 20 cm pay = 9,71 mt` (P3c). Miktarı 9,70 yap → 6.499 TL, altında `Önerilen: …`. Genişliği değiştir → miktar 9,70 kalır. "Önerilene dön".
4b. Ayar değişikliği (P3c, F4): pay 30 → aynı satır 9,71 kalır, pencerede "Ayarlar değişmiş · şimdiki ayarla: … = 9,81 mt" → "Önerilene dön" → 9,81. Pay 20'ye geri.
5. Güneşlik iki adet, 370 ve 325 → 3,90 ve 3,45 mt. Tuvalde ikisi de okunur.
6. Stor 120 × 150 + m² kumaş → 1,80 m².
7. Yedek Al → kaldır-kur → Geri Yükle: katalog, pile, pay, fiyatlı satırlar geri gelir.

Sonuç bu bölüme yazılır; geçerse push, contract arşive.

### §8 sonucu (PM, 2026-10-12, SM-X210, release APK `e4446dc`): 7/7 + 4b
1. ✓ Güncelleme kaldırmadan kuruldu: Deniz, Fiyat Test, siparişler ve ölçüler yerinde; Kumaş Kataloğu, Ayarlar menüleri görünür.
2. ✓ "3lü ×3" (önceden vardı) + "Pilesiz ×1", pay 20; force-stop + açılış sonrası yerinde.
3. ✓ 3 kumaş: Tac Gold V2 670 mt, Woodaluxe Stor Beyaz 450 **m²**, DNZ İpek Gri 300 mt ("İ" tabletin Türkçe klavyesiyle). "ipek" araması yalnız "İpek"i getirdi; "Woodaluxe" çipi süzdü.
4. ✓ 317 cm tül + 3lü + Tac V2: `317 cm × 3 (3lü) + 20 cm pay = 9,71 mt`, `9,71 mt × 670 TL = 6.505,70 TL`. 9,70 → `6.499 TL`, `Önerilen: …9,71 mt`. Genişlik 300 → miktar 9,70 kaldı. Önerilene dön → `300 cm × 3 (3lü) + 20 cm pay = 9,20 mt`, 6.164 TL.
4b. ✓ Pay 30 → satır 9,20 kaldı; pencerede `Ayarlar değişmiş · şimdiki ayarla: 300 cm × 3 (3lü) + 30 cm pay = 9,30 mt`; Önerilene dön → 9,30 (6.231 TL). Pay 20'ye geri.
5. ✓ Güneşlik 370 → `370 cm + 20 cm pay = 3,90 mt` (DNZ İpek: 1.170 TL), 325 → `3,45 mt`. Tuvalde TÜL / GÜNEŞLİK 1 / GÜNEŞLİK 2 alt alta, okunur.
6. ✓ Stor 120 × 150: seçicide yalnız m² kumaş; `120 × 150 cm = 1,80 m²`, `1,80 m² × 450 = 810 TL`.
7. ✓ Yedek Al → Drive → kaldır → kur (boş) → Geri Yükle (Drive'da arama ile `Perde-Yedek-2026-10-12-1239.db`; onay: 3 müşteri, 6 sipariş) → katalog 3 kumaş, pile ×3/×1, pay 20, fiyatlı satırlar (6.164 / 1.170 / 810 TL) yedekten önceki gibi.

**Gözlemler (bloklamaz):**
3. **Yedek "alındı" sayılıyor ama Drive'a çıkmamış olabilir.** Tablet Wi-Fi'a bağlı değilken Drive yüklemeyi "Bağlantı yok" ile duraklattı; uygulama "Yedek dosyası kaydedildi mi?" sorusuna Evet denince "Son yedek: 12:39" yazdı. Bağlantı gelince "3 yükleme tamamlandı": 10-10'daki F1-11 testinin iki yedeği de o güne kadar tablette bekliyormuş (YEDEKLEME contract §8'deki "yedek Drive'a" sonucu yükleme kuyruğu anlamındaydı, dosya buluta 10-12'de çıktı). Uygulama Drive'ın yüklemeyi bitirip bitirmediğini bilemez; en az önlem onay metninde "Drive'da dosyayı görmeden Evet deme" uyarısı. Sahibine sorulacak.
4. **F4'ün dolaylı delinmesi.** Pay 30 iken 9,30'a döndürülen tül, pay 20'ye geri alındıktan sonra aynı pencereye güneşlik eklenince kendiliğinden 9,20 oldu: pencere girdisi değişince penceredeki BÜTÜN otomatik katmanlar o anki ayarla yeniden hesaplanıyor (P1'de kabul edildi). Yani "ayar değişikliği eski siparişi değiştirmez" yalnız siparişe dokunulmadıkça geçerli. Sahibine sorulacak: başka katmanın değişmesi bu katmanı yeniden hesaplatmalı mı?

---

## 9. PM kararları: sahibi itiraz edebilir (2026-10-10)

Sahibi kararları (onaylı): güneşlik tül gibi ve çoklu · Ayarlar menüsü şimdi, yalnız pile + pay · Sipariş Özeti ayrı tur · kural 4 değişikliği.

PM'in verdiği, sahibinin görünce değiştirebileceği kararlar:
- Ayar değişikliği eski siparişleri değiştirmez (F4), katalog fiyatı da (F5).
- Katalogdaki ad düzeltmesi eski siparişlere yansır (F5).
- Pay bütün kumaş ürünlerine tek değer (F10). Perdeci tül/fon için ayrı pay derse ayar ikiye bölünür.
- Güneşlikte pile seçimi yok, katsayı 1 sabit (F2).

## 10. Açık sorular: dev karar VERMEZ

**S1 (P1 dev'i sordu): fiyatı boş katalog kaydı seçilince elle yazılmış birim fiyat silinsin mi?**
PM cevabı: **Hayır.** Katalogda fiyat varsa `unit_price`'a kopyalanır (F5); katalog fiyatı `null` ise katmandaki birim fiyat olduğu gibi kalır. P2'de düzeltilir (`setLayerFabric` + testi).

**S2: birden çok güneşlik + tül etiketleri tuvalde.** P3'te: üst üste binerse dev durur, PM'e döner (§5d).

### P1 sonucu (PM denetimi, 2026-10-10, `d019d5a`)
tsc temiz, jest 712/712 (önce 622). Migration v3 tablo yeniden kurulumuyla, v1→v3 ve v2→v3 testli. Dev'in küçük kararları kabul: `validatePleatType`'a `editingId`, arşivli pile adı çakışma sayılmaz; `setLayerQuantity(null)` elle modda boş; negatif miktar/fiyat yok sayılır; `setLayerFabric` arşivli ve birimi uymayan kumaşı reddeder. Auto miktar pencere girdisi değişince o penceredeki bütün otomatik katmanlarda yeniden hesaplanır (F4 ile uyumlu).

**Emülatör (PM):** dev client'ı başka projenin Metro'su (8081) tuttuğu için release APK (`d019d5a`) dev build'in üstüne veri silinmeden kuruldu. v2 veritabanı (2 arşivli müşteri) açıldı, "Aktif müşteri yok." doğru. Yeni müşteri → sipariş → oda → pencere → tül + stor, stor genişliği 120 → kapat-aç → tül + stor ve 120 yerinde (eksik 6). Emülatörde artık release build var; dev build gerekirse yeniden kurulur.

### P2 notları (dev, 2026-10-10)
- **S1 uygulandı:** `setLayerFabric` katalog fiyatı `null` ise katmandaki birim fiyata dokunmaz (testli).
- **Sorular (PM karar versin, dev bir şey değiştirmedi):**
  1. Kumaş Payı için açılan `NumericKeypad` ölçü ekranının metnini taşıyor: referans "?" ve "Boş bırakılan ölçüler soru işareti olarak işaretlenir, sonra doldurabilirsin." ipucu, ayrıca cm/mt çipleri. Pay için bu ipucu yanlış kaçıyor ("ölçü" değil). §5e'deki "birimsiz mod" prop'u P3'te gelecek; pay alanı için de aynı prop'a ipucu/etiket kapatma eklenebilir mi?
  2. `ActionMenu`'nün `danger` satırı (Pile "Kaldır") kırmızı ikon gösteriyor ama metin koyu: `AppText` `body` varyantının `text-text`i ile `text-danger-fg` çakışıyor. Yeni formlarda inline renkle çözüldü; ActionMenu'ye dokunulmadı (kapsam dışı).
  3. Rail gezinmesi `router.navigate`: detaydan "Kumaş Kataloğu"na gidilince yığın [liste, detay, katalog] kalıyor, geri tuşu detaya döner. İstenirse `replace`/`dismissTo` ile sadeleştirilir.


### P2 sonucu ve dev sorularının cevabı (PM, 2026-10-10, `c643f90`)
tsc temiz, jest 724/724. PM emülatörde Kumaş Kataloğu ve Ayarlar ekranlarını gördü (rail aktif öğe, boş durumlar, pay 20 cm yeniden açılışta yerinde). Sapmalar kabul: pile formunda Kaydet'e basınca doğrulama, pile Kaldır onayı, hata metni için inline `#B3453F`.

**P3'e eklenenler (PM kararı):**
1. `NumericKeypad` "birimsiz mod": `?` yerine boş, ölçü ipucu metni ve cm/mt çipleri gizli, alan birimi (`cm`, `mt`, `m²`, `TL`) sabit sonek. Kumaş Payı da bu moda geçer.
2. `ActionMenu` `danger` satırlarında metin de kırmızı (aynı `AppText` sınıf çakışması; tek yerde düzeltilir).
3. Rail ile üst düzey menü değiştirmek yığını sıfırlar (`dismissAll` + `replace`): katalogdan geri, müşteri detayına dönmez.

### P3 notları (dev, 2026-10-10)
- **DURDUM, S2 gerçekleşti: tuvalde güneşlik + tül etiketleri üst üste biniyor.** Tül ve her güneşlik tam genişlikte panel, etiketleri aynı `labelTop`ta ve aynı ortada ("TÜL", "GÜNEŞLİK", "GÜNEŞLİK" üst üste, okunmuyor; emülatörde tül + 2 güneşlik görüldü). Not işaretleri (`noteMarkerGeometry`, tül/güneşlik için `labelTop - GAP`) de aynı noktaya biner. Yeni çizim kararı gerektiği için dokunmadım. Karar bekleyen: etiketler dikey istiflensin mi, tuvalde numara ("GÜNEŞLİK 1/2") mı, yoksa tek etiket mi? Not: tuval etiketi `productTypeLabel` ile numarasız, panel etiketi numaralı ("Güneşlik 1").
- Renksiz kumaş (renk `null`) renk/varyant sütununda "—" olarak listelenir (contract metni vermedi; küçük karar, PM değiştirebilir).
- Pile çipine ikinci dokunuş seçimi kaldırır (`setLayerPleat(null)`), aksi halde pile temizlenemezdi.
- "+ Yeni Kumaş" (pencere içinden) yalnız ürünün birimini sunar (`FabricFormBox.allowedUnits`): başka birim seçilirse kumaş F6 gereği seçilemez ve listede görünmezdi.
- ActionMenu danger metni: `mergeTextClassName` genelinde değiştirmek riskli olduğundan yalnız ActionMenu'de inline renk (`#B3453F`).

### S2 cevabı (PM, 2026-10-10) ve uygulaması (dev)
Tül + her güneşlik tek DİKEY etiket sütununda (yatayda bugünkü gibi ortalı), sıra: tül, sonra güneşlikler panel sırasıyla. Tuval etiketi panel etiketiyle aynı (`productLayerLabels`: "TÜL", "GÜNEŞLİK 1", "GÜNEŞLİK 2"; tek güneşlik "GÜNEŞLİK"). Satır aralığı = `LABEL_HEIGHT_DP × 1,15` (mevcut bir aralık sabiti yoktu, `LABEL_LINE_PITCH_RATIO`). Sütun bugünkü `tulLabelTop` satırının ortasına ortalanır; gövde altını aşacaksa yukarı kayar (mekanik hizasının üstüne çıkabilir, etiket gizlenmez). Tek tül/tek güneşlik: konum bugünkü (testli).
Sapma (dev): satır aralığı (18,4dp) işaret çapından (22dp) küçük olduğu için işaretler ilk satırda etiketin üstünde (bugünkü kural), sonraki satırlarda KENDİ etiketinin yanında: tek satır sağında, çift satır solunda. Aksi halde işaret bir önceki etiketin metnine ya da alttaki işarete biniyordu.

### P3 / P3b sonucu (PM denetimi, 2026-10-12, `9e84bf4` + `29ae1cc`)
tsc temiz, jest 746/746 (P2 sonunda 724). Fiyat = miktar × birim fiyat, ara yuvarlama yok; boş girdi `null`; pay ve katsayı yalnız ayardan. P2'den gelen üç madde (birimsiz keypad + Kumaş Payı, ActionMenu danger metni, rail yığın sıfırlama) tamam, `railNavigationTarget` testli.
Kabul edilen dev kararları: S2 işaret sapması (satır 2+ etiket yanında); renksiz kumaş "—"; pile çipine ikinci dokunuş seçimi kaldırır; pencereden "+ Yeni Kumaş" yalnız ürünün birimi; ActionMenu'de inline `#B3453F`.
Bulgu: `PricingModal.tsx`'te üç kaynaksız sayı → P3c/C4.
Sahibi P3'ü kağıttaki satırlarla denedi, perdecinin sonuçlarını aynen buldu; payın görünmemesi üzerine P3c açıldı (§7). Cihaz doğrulaması (§8) P3c'den sonra.


### P3c notları (dev, 2026-10-12)
- **C1/C2 uygulandı.** `quantityFormula` (`pricing.ts`) ve genişleyen `quantityBoxState(pricing, missing, suggested, formula)`; beş durum testli, üçüncü satır (ayar değişmiş) hem saf fonksiyonda hem store ile (pay 30 -> kayıtlı 9,71 kalır, `resetLayerQuantity` sonrası 9,81). Alt metne `numberOfLines={2}` konuldu. Yeni eylem yazılmadı.
- **Küçük karar:** otomatik modda önerilen `null` iken kayıtlı miktar dolu olsa bile (örn. pay sonradan boşaltılsa) "önerilen" etiketi gösterilmez ve "Önerilene dön" yoktur (tablo 2. satır aynen). Elle modda eksik neden yoksa yalnız `Önerilen hesaplanamıyor` yazılır.
- **C4 kısmen yapıldı, kalan için PM kararı gerek.** (1) "Son Kullanılanlar" kart genişliği: tasarımda altı kart sol sütunu eşit bölüyor (`flex:1`, aralık 10; sol sütun 1060-48-16-330 = 666) -> `PRICING_RECENT_CARD_WIDTH_RATIO` = (666-50)/6/1060 ≈ 0,097 (eski kod 0,17 idi, yani tasarımdan geniş ve yatay kaydırmalıydı; şimdi tasarım oranında, 6'dan fazla kart yine yatay kayar). (2) Kart yüksekliği: tasarımda 74 -> `PRICING_RECENT_CARD_HEIGHT_RATIO` = 74/876 (modal yüksekliğine oran, alt sınır). (3) **Dar ekranda sütun yüksekliği `screenHeight * 0.3` DEĞİŞMEDİ:** tasarımda dar/yığılmış (stacked) varyant yok, karşılığı bulunamadı; değer uydurmadım. Karar bekleyen: bu yükseklik için oran önerisi (örn. modal yüksekliğinin belli bir payı) PM'den. → PM kararı: 0,3 korundu, adlı sabit `PRICING_STACKED_COLUMNS_HEIGHT_RATIO`.
- Emülatör: çalışan emülatör yok, `adb` yalnız fiziksel tableti (R92X70CN2AY) listeledi; tablete dokunma yasağı nedeniyle denenmedi. PM emülatörde §7/P3c adımlarını kendisi bakar.

### P3c sonucu (PM denetimi + emülatör, 2026-10-12, `4c1d79a` + `e4446dc`)
tsc temiz, jest 758/758. C1–C3 contract'a uygun; C4 kabul (kart oranları tasarımdan hesaplı, dar ekran 0,3 PM kararı). Dev'in iki küçük kararı kabul.
**Emülatör (Perde_Tablet, release APK `e4446dc`, boş veritabanı):** pile "3-lu ×3" (adb Türkçe karakter yazamıyor), pay 20, kumaş Tac–Gold–V2 670 TL, pencere 10+297+10 = 317, tül:
- Otomatik: `317 cm × 3 (3-lu) + 20 cm pay = 9,71 mt`, "ÖNERİLEN" etiketi, alt şerit `9,71 mt × 670 TL = 6.505,70 TL`, satır `3-lu · 9,71 mt × 670 = 6.505,70 TL`. ✓
- Elle 9,70: `Önerilen: 317 cm × 3 (3-lu) + 20 cm pay = 9,71 mt` + "Önerilene dön", `6.499 TL`. ✓ Önerilene dön → 9,71. ✓
- Pay 30 → satır 9,71 kaldı; pencerede `Ayarlar değişmiş · şimdiki ayarla: 317 cm × 3 (3-lu) + 30 cm pay = 9,81 mt` (2 satıra sığdı), etiket yok, "Önerilene dön" → 9,81, `6.572,70 TL`. ✓
- Güneşlik (pay 30): pile bölümü yok, `317 cm + 30 cm pay = 3,47 mt`. ✓ Stor 120×150: `120 × 150 cm = 1,80 m²`. ✓ Pay 20'ye geri alındı.

**Gözlemler (P3c'yi bloklamaz, sonraki tura aday):**
1. "Önerilene dön" bağlantısı koyu renkte, teal değil: `AppText variant="body"` + `text-primary` sınıf çakışması (P2 notu 2'deki ActionMenu sorununun aynısı, `PricingModal.tsx` ~350). Kalıcı çözüm `AppText`'te; tek tek inline renk yamamak yerine ayrı küçük iş.
2. Katalog aynı marka–model–renk–birimden birden çok kayda izin veriyor (emülatörde 3 adet "Tac Gold V2", ikisi fiyatsız; yarım kalan form denemelerinden). Seçicide üç ayırt edilemez "V2" satırı çıkıyor. Kural uydurmadan önce sahibine sorulur: aynı kumaş iki kez girilebilmeli mi?

Sıradaki: §8 SM-X210.
