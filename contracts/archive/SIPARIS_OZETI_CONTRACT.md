# Sipariş Özeti (F1-7) — Contract

**Tarih:** 2026-10-12 · **PM:** Opus · **Dev:** Sonnet
**Kaynaklar:** isterler §3 F1-7 ("liste toplamı → iskonto → anlaşılan tutar → + korniş/aksesuar → kapora / kalan; dört kalem ayrı ayrı gerçek"), §5 veri modeli (`siparis_kalemi`: oda dışı korniş/aksesuar), ekran haritası ("İskonto çizim ekranında DEĞİL, Sipariş Özeti'nde"), tasarım `design/perde-siparis-ekranlari.pdf` s.5 "Sipariş Özeti", tasarım promptu düzeltmeleri (korniş iskonto dışı; toplamlar tutmalı), perdecinin kağıdı (110.669 → anlaşılan 88.000 → alınan 70.000 → kalan 18.000).

**Sahibi kararları (2026-10-12):** iskonto **yazılır**, anlaşılan tutar hesaplanır · korniş/aksesuar **kalem listesi** (ad + miktar × birim fiyat) · kilitleme (F1-8) **ayrı tur** · teslim tarihi **bu ekranda** girilir.

İki tur: **O1** veri + domain (UI yok) → **O2** ekran. Her turda `npx tsc --noEmit` temiz · `npx jest` tamamı geçiyor · emülatörde denendi. **Dev push etmez, tablete dokunmaz.** Satır sonlarını koru; ham kontrol karakteri yazma.

---

## 1. Bu iş ne, ne değil

**Var:** ölçü ekranından "Siparişi Tamamla" ile açılan Sipariş Özeti ekranı; oda oda gruplu ürün satırları (mevcut fiyat verisinden); para zinciri; iskonto, kapora, teslim tarihi girişi; iskonto dışı aksesuar kalemleri; eksik ölçü / eksik fiyat şeridi.

**Yok (bu contract'ta yazılmaz, yer tutucu da konmaz):** Siparişi Kilitle / kilit açma / "Tamamlandı" durumu (F1-8, ayrı tur) · Müşteri Teklifi, İmalat Föyü, Sözleşme düğmeleri (F1-9, Faz 3) · model no ve not düzenleme (F1-4'ün kalanı) · "Yine de Tamamla" (kilit turunun düğmesi) · KDV, yuvarlama, taksit, ödeme geçmişi (kural uydurma, CLAUDE.md kural 4).

---

## 2. Kararlar: KİLİTLİ

**Ö1. Para zinciri (saf fonksiyon, tek yerde):**

```
Liste Toplamı   = Σ ürün satırı tutarı (miktar × birim fiyat; ikisi de doluysa)
İskonto         = usta yazar (TL, pozitif sayı olarak saklanır, ekranda "−" ile)
Anlaşılan Tutar = Liste Toplamı − İskonto
Aksesuar        = Σ aksesuar kalemi tutarı (iskonto DIŞI)
Genel Toplam    = Anlaşılan Tutar + Aksesuar
Alınan Kapora   = usta yazar (TL)
KALAN           = Genel Toplam − Alınan Kapora
```

- **Boş alan:** iskonto ve kapora `null` olabilir (girilmedi). Ekranda `—`, hesapta **0** (iskonto yok / kapora alınmadı). `null` saklanır, `0` yazılmaz; usta `0` yazarsa `0` saklanır.
- **İskonto yazılır, anlaşılan tutar türer** (sahibi kararı). Sonradan ölçü/fiyat değişip Liste Toplamı değişirse iskonto **sabit kalır**, anlaşılan tutar değişir. Bu bilinçli; ekranda ayrıca uyarı yok.
- **Fiyatı eksik satır** (miktar ya da birim fiyat `null`): satır listede görünür, tutarı `—`, Liste Toplamı'na **katılmaz**; şeritte "N satırın fiyatı eksik" yazar (aşağıda Ö5). Eksik satırı 0 TL saymak toplamı sessizce düşürür; şerit bunu görünür kılar.
- Negatif sonuçlar (iskonto liste toplamından büyük, kapora genel toplamdan büyük) **engellenmez**, olduğu gibi gösterilir (`−1.000 TL`). Kural uydurulmaz.
- Para gösterimi mevcut `formatMoney` / `formatMoneyAmount` (kuruşa yuvarlama yalnız gösterimde, F11). Ara yuvarlama yok.
- Toplamlar **saklanmaz**, her render'da türer (F11 ile aynı ilke). Saklanan yalnız: iskonto, kapora, teslim tarihi, aksesuar kalemleri.

**Ö2. Aksesuar kalemleri (`order_items`, isterler §5 `siparis_kalemi`):**
- Alanlar: `name` (zorunlu, kırpılmış), `quantity` (REAL, null olabilir), `unit` (`mt` | `m2` | `adet`, zorunlu), `unit_price` (REAL, null olabilir), `sort_index`. Tutar = miktar × birim fiyat (ikisi doluysa).
- Katalogla bağlantı **yok** (serbest ad; korniş/toplama katalogda değil). Hazır kalem adı listesi **yok** (uydurma); placeholder "ör. Korniş".
- Silme gerçek silmedir (sipariş içi satır; `deleted` tombstone kolonu senkron için var, Faz 1'de satır DB'den silinebilir ya da `deleted=1` — dev mevcut şema kalıbına uyar, notlara yazar).

**Ö3. Teslim tarihi:** `orders.delivery_date` mevcut kolon. Saklama biçimi **`YYYY-MM-DD`** (saat yok, saat dilimi kayması olmasın); gösterim `GG.AA.YYYY`. Sipariş tarihi (`order_date`) **yalnız gösterilir**, düzenlenmez. Teslim tarihi temizlenebilir (`null`).
- Seçici: `@react-native-community/datetimepicker` (Expo SDK 54 uyumlu sürüm). **Kurulum tuzağı:** `npx expo install` ERESOLVE ile düşüyor; çalışan yol: expo'nun seçtiği sürümle `npm install <paket>@<sürüm> --force`, sonra `package-lock.json` farkını kontrol et (`expo-linking` vb. silinmemeli). `--legacy-peer-deps` KULLANMA. Native modül olduğu için release APK yeniden derlenir.
- Teslim tarihinin sipariş tarihinden önce olması engellenmez (kural uydurma).

**Ö4. Ürün satırı:** her oda, odadaki pencerelerin ürün katmanları, ölçü ekranındaki sırayla. Satır içeriği: ürün tipi çipi (mevcut ürün rengi/etiketi: TÜL, FON, GÜNEŞLİK, STOR …; numaralı tül/güneşlik etiketi `productLayerLabels` ile), kumaş adı (`fabricLabel`; seçilmemişse "Kumaş seçilmedi", soluk), miktar + birim (`formatQuantity`; `null` → `—`), `× birim fiyat` (`null` → `—`), satır tutarı (`null` → `—`). Oda başlığında oda adı + oda ara toplamı (yalnız fiyatı tam satırlar). Pencere numarası gösterilmez (tasarımda yok). Odası olup ürünü olmayan oda listelenmez; hiç ürün yoksa boş durum: "Bu siparişte henüz perde yok."

**Ö5. Uyarı şeridi** (tasarımdaki turuncu şerit, engelleyici değil):
- Eksik ölçü: mevcut eksik sayımı (`roomMissing` / `missingSummaryText`) bütün odalar üzerinden: "N ölçü eksik".
- Eksik fiyat: "N satırın fiyatı eksik".
- İkisi de varsa tek şeritte " · " ile. İkisi de yoksa şerit yok.
- Şeritte **"Eksikleri Gör"**: ölçü ekranına geri döner (özetten geri ile aynı). Oda/satır seçimi yapılmaz.

**Ö6. Giriş ve gezinme:**
- Ölçü ekranı üst çubuğunda sağ blokta (`TopBar.tsx`, "Siparişi Tamamla için boş bırakılan yer") **"Siparişi Tamamla"** düğmesi (birincil stil). Siparişte hiç oda yoksa da görünür.
- Yeni route `app/orders/[id]/summary.tsx` (ölçü ekranıyla aynı `[id]` altında; `measurement.tsx`'in id doğrulama kalıbıyla aynı: arşivli/yok sipariş → mevcut davranış).
- Özette geri düğmesi ölçü ekranına döner. §5b: iPad'de donanım geri tuşu yok, geri düğmesi tek çıkış.
- "Siparişi Tamamla" adı kilit turunda anlam kazanacak; bu turda yalnız özeti açar, durum değiştirmez.

**Ö7. Düzen (tasarım s.5, oranlarla, kural 7):** üstte başlık (geri · "Sipariş Özeti · #N" · alt satır "<müşteri> · N oda · N pencere") ve sağda Sipariş Tarihi (salt) / Teslim Tarihi (dokununca seçici) kutuları; altında şerit; gövde iki sütun: **sol** kaydırılabilir oda grupları + en altta **AKSESUAR (İSKONTO DIŞI)** grubu (kalemler + "+ Kalem Ekle"); **sağ** sabit "TUTAR ÖZETİ" kartı (Liste Toplamı · İskonto [düzenlenebilir] · Anlaşılan Tutar [vurgulu] · Aksesuar (iskonto dışı) · Genel Toplam [vurgulu] · Alınan Kapora [düzenlenebilir] · **KALAN** [en büyük vurgu, teal blok]). Sağ sütun genişliği tasarımdan oran (~ 0,3); dar ekranda (mevcut `PRICING_MODAL_STACK_BELOW` benzeri bir eşik, yeni sabit adlı ve gerekçeli) kart solun altına iner. Renk/boyut değerleri mevcut token'lardan; tasarımda olmayan değer uydurulmaz, gerekirse dev durur.
- İskonto ve kapora girişi mevcut `NumericKeypad` **birimsiz kip** (`unitSuffix="TL"`), "Sil" alanı boşaltır (`null`).
- Aksesuar kalemi ekleme/düzenleme: küçük form (mevcut `FormModal` deseni): Ad (metin), Birim çipleri (mt / m² / adet), Miktar ve Birim Fiyat (birimsiz keypad ya da form içi sayı alanı — mevcut kumaş formundaki fiyat alanının kalıbı, `parseNum`). Kalem satırında ⋮ → **Düzenle** / **Sil** (çöp kutusu, kırmızı, onaylı; katalog menü deseni).

---

## 3. Şema: migration v4

- `orders` tablosuna: `discount REAL` (null), `deposit REAL` (null). Var olan kayıtlar `NULL` alır.
- Yeni tablo `order_items`: `id TEXT PK`, `firm_id TEXT`, `order_id TEXT NOT NULL REFERENCES orders(id)`, `sort_index INTEGER NOT NULL`, `name TEXT NOT NULL`, `quantity REAL`, `unit TEXT NOT NULL CHECK (unit IN ('mt','m2','adet'))`, `unit_price REAL`, `updated_at TEXT NOT NULL`, `deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1))`. (Kolon kalıbı mevcut tablolarla aynı.)
- `delivery_date` kolonu zaten var; biçim kararı Ö3.
- **Yedekleme:** `order_items` yedeğe ve geri yüklemeye girer (`COPY_ORDER`, FK sırası: orders'tan sonra). v3 yedeği v4 uygulamaya geri yüklenir (yeni kolonlar/tablo boş).
- `loadAll` / persister diff / `reloadFromDb`: yeni alanlar ve tablo. Tek yazım yolu ilkesi (store farkı) korunur.

## 4. Domain ve store

- Tip: `Order`'a `discount: number | null`, `deposit: number | null`, `items: OrderItem[]` (ya da mevcut yapıya en uygun yer; dev kalıba uyar). `OrderItem` tipi.
- Saf fonksiyonlar (yeni dosya ör. `src/domain/orderSummary.ts`), hepsi testli:
  - `orderSummaryRows(order, fabrics, pleatTypes)` → oda grupları + satırlar (Ö4).
  - `orderMoney(order)` → `{ listTotal, discount, agreed, accessories, grandTotal, deposit, remaining, missingPriceCount }` (Ö1).
  - `itemTotal(item)`, `formatDeliveryDate`, `deliveryDateFromPicker` (Ö3).
  - Eksik ölçü sayımı mevcut fonksiyonlarla; ikinci sayım yazılmaz.
- Store eylemleri (sipariş store'u hangisiyse): `setOrderDiscount`, `setOrderDeposit`, `setDeliveryDate`, `addOrderItem`, `updateOrderItem`, `removeOrderItem`. Kalıcılık mevcut persister ile.

## 5. Testler (zorunlu)

1. Migration v3 → v4: eski siparişler, ürünler, fiyatlar yerinde; `discount`/`deposit` NULL; `order_items` boş. v1/v2 → v4 zinciri.
2. Yedek: v4 verisi (iskonto, kapora, teslim tarihi, 2 aksesuar kalemi) → yedek → geri yükle → aynı. v3 yedeği v4'e geri yüklenir.
3. Para zinciri tasarım örneğiyle: liste 160.348, iskonto 22.348 → anlaşılan 138.000; aksesuar 18 mt × 250 = 4.500 → genel 142.500; kapora 73.500 → kalan 69.000.
4. Perdecinin kağıdıyla: liste 110.669, iskonto 22.669 → anlaşılan 88.000; aksesuar yok; kapora 70.000 → kalan 18.000.
5. `null` iskonto/kapora → 0 sayılır, `null` korunur; `0` yazılınca `0`.
6. Fiyatı eksik satır toplama katılmaz, `missingPriceCount` doğru; oda ara toplamı aynı kurala uyar.
7. Negatif kalan ve negatif anlaşılan tutar olduğu gibi döner.
8. Teslim tarihi `YYYY-MM-DD` saklanır, `GG.AA.YYYY` gösterilir; saat dilimi kayması yok (gün sınırı testi).
9. Satır sırası ölçü ekranıyla aynı; ürünsüz oda listelenmez.

---

## 6. Turlar

### Tur O1: Veri + domain (UI yok)
§3 migration v4 · §4 tipler, saf fonksiyonlar, store eylemleri · yedek/geri yükleme · §5 testleri 1–9.
Emülatör: mevcut verili v3 veritabanı v4'e açılır; müşteri, sipariş, ölçü, fiyatlı satırlar yerinde (uygulama açılıyor, Fiyat Test benzeri bir sipariş açılıyor).

### Tur O2: Ekran
Ö5 şerit · Ö6 giriş/route · Ö7 düzen · teslim tarihi seçici (paket kurulumu Ö3) · iskonto/kapora keypad · aksesuar formu ve ⋮ menüsü.
Emülatör: ölçü ekranından "Siparişi Tamamla" → özet; satırlar ölçü ekranındaki fiyatlarla aynı; iskonto/kapora gir → zincir doğru; aksesuar ekle/düzenle/sil; teslim tarihi seç / temizle; uygulamayı kapat-aç → hepsi yerinde; "Eksikleri Gör" ölçü ekranına döner; dar ekranda kart alta iner (emülatör pencere boyutu ya da dikey yön).

---

## 7. PM cihaz doğrulaması (O2 sonrası, SM-X210, release APK)

1. Güncelleme kaldırmadan kurulur; mevcut siparişler ve fiyatlar yerinde.
2. Fiyat Test #6 → "Siparişi Tamamla" → satırlar ölçü ekranındaki tutarlarla birebir; fiyatı eksik güneşlik satırı `—` ve şeritte sayılıyor; eksik ölçü sayısı ölçü ekranındakiyle aynı.
3. İskonto, kapora, "Korniş 18 mt × 250" kalemi gir → her ara toplam elle hesapla tutuyor; KALAN doğru.
4. Teslim tarihi seç → gösterim `GG.AA.YYYY`; temizle → `—`.
5. Kapat-aç → hepsi yerinde. Yedek Al → kaldır-kur → Geri Yükle → iskonto, kapora, teslim tarihi, aksesuar geri gelir.
6. "Eksikleri Gör" ve geri düğmesi ölçü ekranına döner.

Sonuç bu bölüme yazılır; geçerse push, contract arşive.

## 8. Açık sorular: dev karar VERMEZ
(Dev buraya yazar.)

### O1 notları (dev, 2026-10-12)

- **`Order` alanları:** `discount: number | null`, `deposit: number | null`, `items: OrderItem[]` doğrudan `Order`'da (`src/domain/order.ts`); üçü de zorunlu alan, yeni sipariş `null / null / []` doğar. `OrderItem = { id, name, quantity, unit: FabricUnit, unitPrice }`; sıra `items` dizisindeki sıradır, `sort_index` satıra yazılırken indeksten gelir (katmanlarla aynı kalıp).
- **`order_items` silme semantiği:** mevcut kalıba uyuldu: persister fark üzerinden tombstone yazar (`deleted = 1`), satır DB'den silinmez; `loadAll` `deleted = 0` süzer. Siparişin silinmesi (ya da kalemin dizide kalmaması) kalemi tombstone yapar.
- **Store eylemleri `measurementStore`da** (`src/store/measurement/orderActions.ts`, sipariş düzeyi eylemler zaten orada): `setOrderDiscount`, `setOrderDeposit`, `setDeliveryDate`, `addOrderItem` (id döner, boş ad `null`), `updateOrderItem`, `removeOrderItem`. Ham `set` kullanır, oda geçmişine (undo) girmez; no-op'ta `orders` referansı değişmez. `NaN`/sonsuz tutar reddedilir (no-op).
- **`orderMoney` iki fark:** (1) `discount`/`deposit` sonuçta hesapta kullanılan değerdir (`null` -> 0); siparişteki `null` ekranda `—` için `order.discount` üzerinden okunur. (2) Contract'taki alanlara ek olarak `missingItemPriceCount` (fiyatı eksik aksesuar kalemi sayısı) döner; `missingPriceCount` yalnız ÜRÜN satırlarını sayar (Ö5 "N satırın fiyatı eksik" bununla). Aksesuarın fiyatı eksikse şeritte gösterilip gösterilmeyeceği O2 için PM kararı (şimdilik yalnız veri var).
- **`orderSummaryRows`** satır alanlarına `pleatName` ve `layerType` eklendi (tasarım Ö4'te pile adı yok, ekran kullanmak zorunda değil); `pleatTypes` parametresi bunun için.
- **Migration v4** mevcut v3 tablo adlarıyla birebir (`orders` `ALTER ADD COLUMN`, `order_items` yeni tablo + `idx_order_items_order`). Eski testlerdeki sürüm sayıları (3 -> 4) güncellendi.
- **Teslim tarihi:** `formatDeliveryDate(stored | null)` ve `deliveryDateFromPicker(Date)`; seçici `Date`ten stored değere geri dönüş (`Date` kurma, seçicinin başlangıç değeri) O2'de, paketle birlikte.


### O1 sonucu (PM denetimi, 2026-10-12, `7664342`)
tsc temiz, jest 816/816 (+34). Binary/ham kontrol karakteri yok. `orderMoney` Ö1 formülünün birebir karşılığı; iki örnek (tasarım, perdeci kağıdı) testli. Migration v4 `ALTER TABLE` + yeni tablo; v1/v2/v3 → v4 ve yedek round-trip testli. Emülatör (PM): v3 verili uygulama v4'e açıldı, Test #1'in fiyatlı satırları yerinde (`3-lu · 9,81 mt × 670 = 6.572,70 TL`).
Dev kararları kabul: `order_items` tombstone (`deleted=1`, `loadAll` süzer); store eylemleri `measurementStore`/`orderActions.ts`, undo geçmişine girmez; `pleatName`/`layerType` satırda; seçici başlangıç değeri O2'de.
**O2 için PM kararı (dev notu 2):** şeritteki eksik fiyat sayısı = `missingPriceCount + missingItemPriceCount`, metin "N satırın fiyatı eksik" (aksesuar kalemi de bir satır). Aksesuar grubunda fiyatı eksik kalemin tutarı `—`.
O1 emülatörde doğrulandığı için push edildi; cihaz doğrulaması (§7) O2 sonrası.

### O2 notları (dev, 2026-10-12)

- **Paket:** `@react-native-community/datetimepicker` `8.4.4` (Expo SDK 54 `bundledNativeModules.json`), `npm install ... --force`; `package-lock.json` farkı yalnız ekleme (paket + `invariant` zaten vardı), hiçbir paket silinmedi. `package.json`da `8.4.4` sabit (caret yok, Expo kalıbı). Native modül, release APK yeniden derlendi.
- **Yeni sabitler (`src/theme/layout.ts`):** `LAYOUT.summaryCard` = oran 0,3, min 300, max 440 (Ö7 "~0,3"; alt sınır "Aksesuar (iskonto dışı)" + "142.500 TL" sığsın, üst sınır geniş ekranda şişmesin). `LAYOUT.summaryDateBox` = oran 0,128 (tasarım ~80/626), min 140, max 190. `SUMMARY_STACK_BELOW` = 860 dp: altında kart oda listesinin altına iner, tek kaydırma alanı (kart min 300 + boşluklar düşünce sol sütun ~500 dp'ye iner, satır sıkışır). Üçü de tasarımda sayısal karşılığı olmayan DEV kararı; tek satır değişir.
- **Domain ek (testli):** `orderWarningText` (şerit metni, `missingPriceCount + missingItemPriceCount`), `summarySubtitle`, `deliveryDateToPickerValue`, `buildOrderItemInput` (aksesuar formu; boş miktar/fiyat `null`, ayrıştırılamayan metin form geçersiz). jest 816 -> 825.
- **Seçici davranışı:** Android'de sistemin tarih penceresi (`DateTimePickerAndroid.open`, dil emülatörde İngilizce, cihaz diline uyar), CANCEL/OK; iOS'ta `display="inline"` takvimi taşıyan uygulama içi kutu (Vazgeç / Tamam), iOS yolu emülatörde denenemedi (yalnız tsc). Başlangıç değeri kayıtlı tarih, yoksa bugün. Temizleme: Teslim Tarihi kutusundaki × (seçiliyken görünür), seçicide "temizle" olmadığı için ayrı düğme.
- **Aksesuar formu:** `FormModal` + metin alanları (kumaş formu kalıbı, `parseNum`), keypad değil. Klavye açıkken landscape'te Miktar/Fiyat alanları form kaydırmasının altında kalıyor (mevcut `FormModal` davranışı, kumaş formunda da aynı); alanlara klavyeyi kapatıp dokunularak ulaşılıyor.
- **Sil:** ⋮ menüsü Düzenle / Sil (kırmızı çöp kutusu), Sil sistem `Alert` onayı ("Kalem silinsin mi?", katalogdaki Kaldır kalıbı). Kalem satırına dokunmak da düzenlemeyi açar.
- **İskonto/kapora:** `NumericKeypad` birimsiz kip (`unitSuffix="TL"`), ekranda iskonto `−1.000 TL`, `null` iken `—`. Negatif iskonto girişi keypad'den mümkün değil, `0` iskonto `0 TL` (eksi işareti yok).
- **Geri/Eksikleri Gör:** ikisi de `router.back()`; geri yığını boşsa (derin bağlantı) ölçü ekranına `replace`. "Siparişi Tamamla" önce satır içi oda adı düzenlemesini kaydeder (`commitEditingRoomName`), sonra özeti açar.
- **Çip etiketi:** `productLayerLabels` çıktısı büyük harfle ("GÜNEŞLİK 1", "SOL FON"); tasarımdaki sade "TÜL/FON/STOR" yerine numara/taraf ekli, çünkü contract Ö4 numaralı etiketi istiyor. Güneşlik/jaluzi çipi nötr (`ProductRow` ile aynı).

### O2 emülatör (dev, 2026-10-12, Perde_Tablet 1280x800 dp)
Test #1: Siparişi Tamamla -> özet; TÜL `Tac - Gold - V2` 9,81 mt x 670 = 6.572,70 TL (ölçü ekranıyla aynı), güneşlik/stor satırları `—`, şerit "2 ölçü eksik · 3 satırın fiyatı eksik", Liste 6.572,70. İskonto 1000 -> anlaşılan 5.572,70; kapora 2000; Korniş 18 mt x 250 -> aksesuar 4.500, genel 10.072,70, KALAN 8.072,70; düzenle 20 mt -> 5.000 / 10.572,70 / 8.572,70; Sil + onay -> aksesuar 0, KALAN 3.572,70. Teslim tarihi 28.10.2026 seçildi, uygulama force-stop + yeniden açılış sonrası iskonto/kapora/kalem/tarih yerinde; × ile temizlenince `—`. Eksikleri Gör ölçü ekranına döndü. `wm size 1200x1920` (600 dp) iken kart oda listesinin altına indi.


### O2 sonucu ve §7 cihaz doğrulaması (PM, 2026-10-12, `d0a6ff7`, SM-X210 release APK): 6/6
tsc temiz, jest 825/825. `package-lock.json` farkı yalnız ekleme (datetimepicker 8.4.4), silinen paket yok. Binary yok.
1. ✓ Kaldırmadan kurulum; Deniz, Fiyat Test, siparişler, fiyatlar yerinde. Ölçü ekranında sağ üstte "Siparişi Tamamla".
2. ✓ Fiyat Test #6 özeti: TÜL 9,30 mt × 670 = 6.231 · GÜNEŞLİK 1 3,90 × 300 = 1.170 · STOR 1 1,80 m² × 450 = 810 · GÜNEŞLİK 2/3 "Kumaş seçilmedi", `—`. Oda ve Liste Toplamı 8.211 (elle tutuyor). Şerit "2 ölçü eksik · 2 satırın fiyatı eksik"; ölçü ekranı da "2 ölçü eksik".
3. ✓ İskonto 211 → Anlaşılan 8.000; Korniş 18 mt × 250 = 4.500 → Genel 12.500; Kapora 3.000 → **KALAN 9.500** (elle tutuyor). İskonto `−211 TL` gösterimi.
4. ✓ Teslim tarihi: Android seçici Türkçe ("12 Eki Pzt", İPTAL/TAMAM), 24 Ekim → `24.10.2026`; × ile `—`; yeniden seçildi.
5. ✓ Force-stop + açılış: hepsi yerinde. Yedek Al → Drive ("1 yükleme tamamlandı" Drive'da görüldükten sonra Evet) → kaldır → kur (boş) → Geri Yükle ("3 müşteri, 6 sipariş") → teslim tarihi, iskonto, korniş, kapora, KALAN 9.500 geri geldi.
6. ✓ "Eksikleri Gör" ve geri düğmesi ölçü ekranına döndü.

**Gözlem (bloklamaz, sonraki küçük iş):** aksesuar formunda (ve kumaş formunda, aynı `FormModal`) yatay ekranda klavye açıkken Miktar/Birim Fiyat alanları formun görünmeyen kısmında kalıyor; alana dokununca yazılan rakam görünmeyen alana gidiyor. Cihazda PM bu yüzden yanlış miktar girdi ("1825018") ve düzeltti. Perdeci için gerçek bir tuzak: form klavyeye göre kaymalı ya da odaklanan alanı görünür yapmalı.
Geçti; push, arşiv.
