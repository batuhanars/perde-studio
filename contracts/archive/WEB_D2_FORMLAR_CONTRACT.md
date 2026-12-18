# Web D2: Panelden formlar (müşteri, sipariş aç, başlık) + gönderim kapısı + numara çakışması — Contract

**Tarih:** 2026-12-18 · **PM:** Opus · **Dev:** Sonnet
**Durum:** BİTTİ (2026-12-18, PM canlı doğrulaması). DEVREDİLDİ (2026-12-18, sahibi: "önerilerini onayladım", iki tur).
**Kaynak:** vault `perde-app-faz2-tasarim.md` §9.10 "Dilim 2 sırası" (2). Önceki: `archive/WEB_D1_DUZENLEME_TUTUSU_CONTRACT.md` (tutuş, `client_id`, `edit_held`).

Dev push etmez, uzağa (`db push`) uygulamaz; o PM'in işi. Contract dışı bir şey gerekirse durur, PM'e döner. Kod İngilizce, arayüz metni Türkçe (kök `CLAUDE.md`). `supabase-js` panelde yalnız `panel/src/lib/api.ts`te.

---

## 0. Amaç ve sınır

Panelde ilk yazma: müşteri ekle / düzenle, müşteriye sipariş aç, siparişin başlığını (teslim tarihi, not) düzenle, tamamlanmış siparişi tabletteki gibi "Düzenlemek için aç".

**Kapsam dışı (sahibi onaylı):**
- **Model no** panele girmez. Tablette Revize D'de arayüzden kalktı (veri durur, ekran/belge/arama yok).
- Müşteri arşivleme, arşivden çıkarma, silme (ayrı küçük tur).
- Para (iskonto, kapora, ödemeler, ürün durumu, aksesuar): D3. Ölçü düzenleme: D4.
- Panelde çevrimdışı kuyruk yok. Tablet sürümü yok (bu turun hiçbir parçası yeni APK istemez).

## 1. Kararlar (sahibi onaylı, 2026-12-18)

1. **Tek yazma yolu `sync_push`.** Panel tabletin RPC'siyle yazar; RLS, `edit_held`, kapı kendiliğinden geçerli. Panele özel yazma RPC'si yazılmaz.
2. **Gönderim kapısı = `client_id` zorunlu.** 1.0.20 (D1) ile 1.0.19 aynı `client_schema` (27) gönderiyor; sayı ayırt etmez. 1.0.20 her push'ta `client_id` yollar, 1.0.19 yollamaz. Bu yüzden `client_id`siz push `update_required` (SY426) ile reddedilir. 1.0.19 SY426'yı tanır: veri yerelde bekler, güncelleme bandı çıkar.
3. **Müşteri tutuşsuz, son yazan kazanır.** Kurallar tabletle aynı (ad, telefon, adres zorunlu; `isCustomerComplete`).
4. **Panelden açılan sipariş boş doğar** (oda yok), numarayı sunucu sayacından alır, **tutuş almaz** (tablet hemen alabilsin).
5. **Başlık düzenleme tutuşla:** Düzenle → panel tutuşu (30 dk, D1'deki claim) → Kaydet / Vazgeç tutuşu bırakır.
6. **Numara çakışması (A):** aynı firmada aynı numarayla gelen **yeni** sipariş reddedilmez; sunucu ona sayaçtan sıradaki numarayı verir. Tablet bir sonraki çekmede yeni numarayı görür.

## 2. Sunucu — migration `supabase/migrations/20261218000000_web_d2.sql`

### 2a. `client_id` kapısı
- `sync_push`: yükte `client_id` yoksa ya da `null` ise **hiçbir satır yazılmadan** `raise exception 'update_required' using errcode = 'SY426'` (mevcut `client_schema` denetiminin hemen arkasında). D1'in "yoksa eski davranış" dalı kalkar.
- `sync_pull` **değişmez** (çekmek zararsız; panel `client_id`siz çeker).
- `create or replace` ile; imza, yetkiler ve geri kalan davranış bire bir aynı. Fonksiyon gövdesi yeniden yazılırken D1 migration'ının son hâli temel alınır (`20261217000000_order_edit_holds.sql` + D1a düzeltmesi `9526e7e` hangi dosyadaysa).

### 2b. Numara çakışması
- `orders` satırı **yeni** (bulutta o `id` yok) ve aynı `company_id` + `number` başka bir siparişte varsa: numara `order_number_counters` üzerinden atomik olarak sıradakiyle değiştirilir (sayaç satırı kilitlenir, `reserve_order_numbers` deseni), satır o numarayla yazılır. Reddedilmez.
- **Var olan** sipariş satırında numara değişmez: yükteki `number` bulutta duranla farklıysa bulutta duran korunur (tablet numarayı oluşturduktan sonra hiç değiştirmez; bu kural eski yerel numarayla gelen sonraki push'ların unique hatasına düşmesini önler).
- `accepted` girdisine yeniden numaralandığında `number` eklenebilir (bilgi; 1.0.20 yok sayar).
- **Tablet yeni numarayı almalı (zorunlu ölçüt).** Dev, tabletin çekme yolunu okur: kendi yazdığı satırın yankısını (`sync_txid`, `row_version` vb.) atlıyorsa, sunucunun değiştirdiği numara tablete hiç inmez. Bu durumda sunucu tarafında tabletin satırı yeniden çekmesini sağlayan bir yol bulunur (ör. numara değişikliği satırın sürümünü/işaretini tabletin atlamayacağı biçimde ilerletir). **Tablet kodu değişmeden** çözülemiyorsa dev durur, PM'e döner.
- Tablet jest testi (§5) bunu kanıtlar.

### 2c. pgTAP (mevcut `supabase/tests/` düzeni)
1. `client_id`siz push → SY426, hiçbir tabloda satır değişmez.
2. `client_id`li push → bugünkü davranış (D1 testlerinin tamamı geçer; `client_id`siz eski testler `client_id`li olacak biçimde güncellenir, sayısı raporda).
3. Yeni sipariş, numarası başka siparişte var → kabul, numara = sayaçtaki sıradaki, sayaç ilerler, iki sipariş de durur.
4. Var olan sipariş, yükte farklı numara → bulutta duran numara korunur, diğer alanlar yazılır.
5. Eşzamanlı iki yeni sipariş aynı numarayla → ikisi farklı numara alır.
6. `sync_pull` `client_id`siz çalışır.

## 3. Ortak kod (`shared/`)

- **Yeni sipariş kurucusu:** `orderActions.ts` `createOrder` içindeki `Order` literali saf bir fonksiyona taşınır (ör. `shared/domain/order.ts` `newOrder({ id, customerId, number, orderDate })`). Tablet onu kullanır, **davranış değişmez** (eşdeğerlik testi). Panel de onu kullanır.
- **Müşteri:** tablette müşteri formunun kırpma/normalleştirme kuralları (ad, telefon, adres) store'da ya da ekranda duruyorsa saf fonksiyon olarak `shared/domain/customer.ts`e taşınır, tablet aynı fonksiyonu kullanır. Zaten sharedda ise dokunulmaz.
- **Push yükü kurucu:** yerel satırlardan `sync_push` yükünü kuran saf yardımcı (`toCloud` kullanır). Tablet motoru bunu zaten bir yerde yapıyorsa o paylaşılır; yoksa panel için `shared/sync/` altında küçük bir fonksiyon + test.
- Tablet testleri (jest) her taşınan fonksiyon için.

## 4. Panel

### 4a. Veri katmanı
- `api.companyData.push(payload)`: `sync_push`, yüke `client_schema: CLOUD_SCHEMA_VERSION`, `client_id: getPanelClientId()`. Dönüşteki `rejected` boş değilse hata (ret nedenine göre Türkçe mesaj: `edit_held` → D1'deki "Bu siparişi … düzenliyor" metni; `permission`; `invalid` → genel). SY426 panelde beklenmez ama gelirse "Sayfayı yenileyin" mesajı.
- `api.orders.reserveNumber()`: `reserve_order_numbers(1)` → `first_number`.
- Başarılı yazımdan sonra şirket verisi sorgusu tazelenir (mevcut `useCompanyData` anahtarı). Ek sorgu yok.
- Mock katmanı: push + reserveNumber bellekte çalışır (mock modda akışlar denenebilsin).

### 4b. Müşteri
- **Müşteriler sayfası:** "Yeni Müşteri" düğmesi → form (Ad, Telefon, Adres). Kaydet `isCustomerComplete` doğru olunca açık. Kaydedince müşteri detayına gider.
- **Müşteri detayı:** "Düzenle" → aynı form, dolu. Arşivdeki müşteride düğmeler yok.
- Telefon alanı panelin mevcut biçimiyle (`panel/src/lib/phone.ts`) uyumlu; kaydedilen değer tabletin kaydettiği biçimle aynı.

### 4c. Sipariş aç
- Müşteri detayında "Yeni Sipariş" (arşivdeki müşteride yok; tablette yeni sipariş başka koşula bağlıysa aynısı). Numara `reserveNumber`, sipariş `newOrder`, push, sonra `/orders/:id`.
- Sipariş sayfası boş siparişi bugünkü gibi gösterir ("Oda yok"). Tutuş alınmaz.

### 4d. Başlık (teslim tarihi + not)
- Sipariş sayfasının başında "Düzenle":
  - Tutuş boşsa claim → form: Teslim tarihi (tarih seçici, boş bırakılabilir) ve Not (çok satırlı, boş = `null`). Kaydet → push → release. Vazgeç → release. Sekme kapanırsa tutuş 30 dk'da düşer (D1).
  - Tutuş başkasındaysa düğme pasif; D1'in tutuş satırı zaten görünür.
- Tamamlanmış (kilitli) siparişte "Düzenlemek için aç": tablettekinin aynısı (`LockedStrip` / `confirmOrderLock` / ölçü ekranı yolunu oku; onay metni dahil). Tablette açmanın yan etkisi (sözleşme, imza vb.) shared'da değilse ve panelde yeniden yazmak gerekiyorsa dur, PM'e dön.
- Model no hiçbir yerde gösterilmez.

### 4e. Arayüz
- shadcn bileşenleri (Dialog/Sheet, Input, Textarea, Button), mevcut sayfa dili. Yeni tasarım turu yok; tablo tasarımına dokunulmaz.
- Kaydederken düğme yükleniyor durumunda; hata formun içinde, girilenler kaybolmaz.

## 5. Testler (zorunlu)
1. pgTAP §2c 1–6.
2. Jest (tablet): `newOrder` eşdeğerliği (tabletin bugünkü `createOrder` çıktısıyla, `id`/tarih hariç birebir); taşınan müşteri fonksiyonları; push yükü kurucu.
3. Jest (tablet, numara): tablet #N siparişi push eder, sunucu #M ile kabul etti ve çekmede #M döndü → store'da sipariş #M, `orderNumberFloor` ≥ M, sonraki yeni sipariş M+1 ya da sonrası. Var olan sipariş sonraki push'ta #M ile gider.
4. `npx tsc --noEmit` + `npx jest` (mobile), `npm run build` + `npm run lint` (panel) temiz.

## 6. Alt görevler (her biri ayrı commit)
- **D2a** sunucu: migration + pgTAP (§2). Yerel Supabase'te çalıştır.
- **D2b** ortak kod + tablet testleri (§3, §5.2–5.3).
- **D2c** panel veri katmanı + müşteri formları (§4a, §4b).
- **D2d** panel sipariş aç + başlık + Düzenlemek için aç (§4c, §4d), mock'ta uçtan uca.

## 7. PM doğrulaması
- Uzağa uygulamadan önce: perdecinin tabletinin 1.0.20 olduğu doğrulanır (sahibine sorulur ya da bulutta son push'ların `client_id` taşıyıp taşımadığına bakılır). Değilse migration bekler.
- Migration uzağa, RLS/grant/secdef denetimi.
- Canlı (sahibinin hesabı, S1 Test): panelden müşteri ekle → tablette görünür; tablette düzenle → panelde görünür; panelden sipariş aç → tablette ölçü girilir; başlık düzenle (tutuş görünür, Vazgeç/Kaydet bırakır); tutulan siparişte Düzenle pasif; kilitli siparişte Düzenlemek için aç.
- Numara çakışması: emülatör çevrimdışı yeni sipariş, bu arada panelden aynı müşteriye sipariş → tablet bağlanınca kabul, tablette yeni numara.
- 1.0.19 davranışı: mümkünse eski APK ile push → "Güncelleme gerekli", veri yerelde.
- Sonra push.
