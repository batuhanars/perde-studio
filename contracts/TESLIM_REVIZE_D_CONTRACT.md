# Teslim Revizeleri D: Arşiv Ekranı, Silme, En Yeni Üstte — Contract

**Tarih:** 2026-10-20 · **PM:** Opus · **Dev:** Sonnet
**Kaynak:** 2026-10-20 teslim revizeleri (sahibi aktardı, perdeci isteği). Önceki arşiv kararları: `contracts/archive/ARSIV_ARAMA_CONTRACT.md` (arşiv = `archived_at`; Arşivdekiler çipi; Arşivden Çıkar) ve `KALICILIK_SQLITE_CONTRACT.md` (silme ≠ arşiv; silme store farkından tombstone `deleted = 1`).
**Bağımlılık:** A, B ve C'den bağımsız; **migration yok**. Sıra sahibinin; A/B ile aynı anda yapılırsa çakışan dosyalar (`OrderSummaryScreen` değil, `customers/` ve `settings/`) dev tarafından birleştirilir.

**Sahibi kararları (2026-10-20):**
- Arşivlenenler **ayrı bir Arşiv ekranında** listelenir. Müşteriler ekranındaki "Arşivdekiler" çipi kalkar. Aktif listelerde arşivliler zaten görünmüyor; bu değişmez.
- Perdeci müşteri ve sipariş **silebilir**. Silme **yalnız Arşiv ekranından** yapılır: önce arşivle, sonra sil. Arşivleme kalır.
- **İmzalı sipariş silinemez.** İmzasız sipariş silinebilir (test verisi, yanlış açılan sipariş).
- **Müşteri listesinde ve pile listesinde en yeni üstte.** Kumaş kataloğu alfabetik kalır. Sipariş listesi zaten en yeni üstte.
- **Model No alanı kalkar (2026-10-21).** Kağıttaki TAC formundan gelmişti, anlamı hiç tanımlanmadı; perdeci de "model no ne?" diye sordu, kağıtta da kullanmıyor.

Turlar sırayla: **D1** (sıra + sipariş numarası) → **D2** (Arşiv ekranı) → **D3** (silme) → **D4** (Model No kalkar). Her turun sonunda `npx tsc --noEmit` temiz, `npx jest` tamamı geçiyor, emülatörde denenmiş ve ayrı commit atılmış olur. **Dev push etmez, tablete dokunmaz.** Satır sonlarını koru, ham kontrol karakteri yazma.

## 1. Ne var, ne yok
**Var:** D-a … D-g aşağıda.
**Yok:**
- Çöp kutusu ya da silmeyi geri alma (arşiv zaten o işi görüyor; silme kalıcıdır).
- İmzalı siparişi silmenin bir yolu (kilit açmak imzayı siler, sipariş ancak ondan sonra imzasız sayılır; bu bilinçli bir yol, ek bir şey yapılmaz).
- Kumaş, pile ve sözleşme maddesi silme (onlar arşivlenir, değişmez).
- Toplu silme ya da çoklu seçim.
- Tombstone'ların veritabanından temizlenmesi (Faz 2 senkron tasarımına kalır).

## 2. Kararlar: KİLİTLİ

### D1 · Sıra ve numara

**D-a. En yeni üstte.**
- **Müşteriler:** Müşteriler ekranındaki liste ve arama sonuçlarının müşteri bölümü `createdAt` azalan sırayla gösterilir; eşitlikte `id`. Sıralama tek bir saf fonksiyonda (`compareCustomersNewestFirst`); `filterCustomers` ve `searchArchive` onu kullanır. Bugün sıra store'daki ekleme sırasıydı, yani en eski üstteydi.
- **Pile:** Ayarlar'daki pile listesi (`PleatTypesCard`) ve fiyat penceresindeki pile seçenekleri `sortIndex` azalan sırayla gösterilir (tek yardımcı: `pleatTypesNewestFirst`). Saklanan `sortIndex` değişmez.
- Kumaş kataloğu, siparişler ve sözleşme maddeleri **değişmez**. Sözleşme maddelerinin sırası, sözleşmedeki madde sırasıdır.

**D-b. Sipariş numarası geri verilmez.** Silinen siparişin numarası yeni siparişe verilmez.
- `loadAll` en büyük sipariş numarasını **silinmişler dahil** okur: `SELECT MAX(number) FROM orders`, `deleted` filtresi yok.
- Store bunu `orderNumberFloor` olarak tutar. `nextOrderNumber(orders, floor)` = `max(en büyük canlı numara, floor) + 1`. Yeni sipariş açılınca `floor` güncellenir.
- Migration gerekmez: tombstone satırı numarasıyla birlikte veritabanında kalır. Yedek de tombstone satırları taşıyor; dev geri yüklemeden sonra da numaranın atlamadığını doğrular.

### D2 · Arşiv ekranı

**D-c. Menü ve ekran.**
- Sol menü sırası `Müşteriler · Kumaş Kataloğu · Arşiv · Ayarlar`. Yeni öğe: `key 'archive'`, `href '/archive'`, ikon mevcut `archive` ikonu. `activeRailItem` ve testleri güncellenir.
- Ekran başlığı `Arşiv`. Üst çubuk Müşteriler ekranıyla aynı dilde.
- Arama çubuğu: metin araması ve tarih aralığı çipi, bugünkü arşiv görünümünün davranışıyla (`searchArchive`, `view: 'archived'`). Tümü / Bu ay çipleri **yok**.
- Liste bugünkü arşiv görünümünün iki bölümü: `Müşteriler · N` (arşivli müşteri kartları, `Arşivlendi · tarih`) ve sipariş satırları. Sıra `archivedAt` azalan: en son arşivlenen üstte.
- Boş durumda `Arşivde kayıt yok.` yazar. Aramada sonuç yoksa Müşteriler ekranındaki boş arama metni kullanılır.

**D-d. Müşteriler ekranından kalkan.**
- `CustomerSearchBar`'da `Arşivdekiler` çipi ve `archived` görünümü kalkar. `ArchiveView` tipinden `archived` değeri Müşteriler ekranı için çıkar; arşiv ekranı kendi sabit görünümünü kullanır.
- `Arşivden Çıkar` artık yalnız Arşiv ekranında. Arşivden çıkan kayıt Müşteriler'de görünür.
- `RestoreMenuButton` ve ilgili bileşenler Arşiv ekranına taşınır; kopyalanmaz.

### D3 · Silme

**D-e. Kurallar (saf fonksiyonlarda, `domain/`).**
- `canDeleteOrder(order, contract)`: sipariş arşivli **ve** sözleşmesinde hiç imza yok (`!hasAnySignature(contract)`). Tek imza bile varsa silinemez.
- `canDeleteCustomer(customer, orders, contracts)`: müşteri arşivli **ve** müşterinin silinmemiş hiçbir siparişinde imza yok. Siparişin arşivli ya da aktif olması fark etmez.
- Engel sebebi metin olarak döner ki ekran gösterebilsin:
  - Sipariş: `Bu siparişin imzalı sözleşmesi var, silinemez. Arşivde kalabilir.`
  - Müşteri: `Bu müşterinin imzalı siparişi var, silinemez. Arşivde kalabilir.`

**D-f. Ekran ve eylem.**
- Arşiv ekranındaki her müşteri kartının ve sipariş satırının mevcut `⋮` menüsüne `Arşivden Çıkar`'ın altında, yıkıcı renkte `Kalıcı Olarak Sil` gelir.
- Silinemiyorsa menü öğesi yine görünür, dokununca engel metni bir `Alert` ile çıkar (tek düğme `Tamam`).
- Silinebiliyorsa onay `Alert`'i, düğmeler `Vazgeç` · `Sil` (destructive):
  - Sipariş: başlık `Sipariş #142 silinsin mi?`, metin `Bu işlem geri alınamaz.`
  - Müşteri: başlık `Ahmet Yılmaz silinsin mi?`, metin `Müşteri ve 3 siparişi kalıcı olarak silinecek. Bu işlem geri alınamaz.` Siparişi yoksa `Müşteri kalıcı olarak silinecek. Bu işlem geri alınamaz.`
- Store eylemleri `deleteOrder(orderId)` ve `deleteCustomer(customerId)` (müşteri + bütün siparişleri) store'dan **çıkarır**. Persister farkı çocuk satırlarla birlikte tombstone yazar (`deleted = 1`): oda, pencere, parça, katman, aksesuar ve imzasız sözleşme satırı. Yeni bir yazım yolu açılmaz.
- Eylemler kuralı kendileri de denetler (`canDelete…` false ise no-op, `false` döner); ekran tek koruma değildir.
- Silinen müşteri ya da sipariş açık bir ekrandaysa (detay, ölçü, özet) o ekran bugünkü "kayıt bulunamadı" davranışıyla geri döner. Dev bunu dener, olmuyorsa §6'ya yazar.
- `persistence/diff.ts`'deki "silme yok" yorumları müşteri ve sipariş için güncellenir.

### D4 · Model No kalkar

**D-g.** Sipariş Özeti üst çubuğundaki `MODEL NO` kutusu, formu ve `setOrderModelNo` eylemi kalkar (Sipariş Başlığı contract H-b geri alınır). Üst çubukta `SİPARİŞ TARİHİ` ve `TESLİM TARİHİ` kalır; dar ekran düzeni yeniden kontrol edilir.
- **Veri kalır:** `orders.model_no` sütunu, `Order.modelNo` alanı, `rows.ts` eşlemesi ve yedek **değişmez** (migration yok; girilmiş değer kaybolmaz, yedek round-trip bozulmaz). Alan yalnız arayüzden kalkar; tipteki yorumuna "arayüzde yok (Teslim D-g), veri korunur" yazılır.
- Model no zaten hiçbir belgeye basılmıyor ve aramaya girmiyor; dev bunu doğrular, değişiklik gerekmez.
- Testler: üst çubuk testleri ve `setOrderModelNo` testleri güncellenir/kalkar; kalıcılık testinde model no round-trip'i kalır.

## 3. Testler (zorunlu)
1. **Sıralama:** müşteriler `createdAt` azalan; arama sonucu da aynı sıra; pile `sortIndex` azalan, saklanan sıra aynı.
2. **Numara:** 141, 142, 143 → 143 silinir → yeni sipariş 144. Uygulama yeniden açılınca (loadAll) da 144. Yedekten geri yüklemede de 144.
3. **Kurallar:** aktif sipariş silinemez; arşivli + imzasız silinir; arşivli + tek imzalı silinemez; müşterinin bir siparişi imzalıysa müşteri silinemez (o sipariş aktif ya da arşivli); aktif müşteri silinemez.
4. **Silme kalıcılığı:** `deleteCustomer` sonrası müşteri, siparişleri ve bütün çocuk satırlar `deleted = 1`; yeniden açılışta yok; arama dizininde yok; başka müşteriye dokunulmamış.
5. **Menü:** `RAIL_ITEMS` sırası, `/archive` aktif öğe.

## 4. Emülatör
Scratchpad'e `rd-` önekli ekran görüntüleri:
- Üç müşteri sırayla ekle → listede en son eklenen üstte. Ayarlar'da pile ekle → listenin üstünde, fiyat penceresinde ilk seçenek.
- Test müşterisi + iki sipariş → müşteriyi arşivle → Müşteriler'de yok, Arşiv'de var; Müşteriler'de `Arşivdekiler` çipi yok.
- Arşiv'de `Kalıcı Olarak Sil` → onay metninde `2 siparişi` → sil → arşivde de yok. Force-stop sonrası da yok. Yeni sipariş açınca numara atlamış.
- İmzalı siparişi olan müşteriyi arşivle → `Kalıcı Olarak Sil` → engel metni, kayıt yerinde.
- `Arşivden Çıkar` → Müşteriler'de geri.
- Sipariş Özeti üst çubuğunda Model No yok; dar pencerede üst çubuk taşmıyor.
- Dar pencere (`wm size`): menüde dört öğe taşmıyor (rail genişliği `RAIL_GENISLIK` kararıyla sabit).

## 5. PM doğrulaması
Tablet perdecide; doğrulama **emülatörde, release APK ile**. Eski APK + veri → yeni APK üstüne kurulur → veri aynı → §4 ölçülerek. Geçerse push. Gönderim sahibi tarafından WhatsApp'tan APK ile (öncesinde perdeciye Drive yedeği aldırılır).

## 6. Açık sorular: dev karar VERMEZ
(Dev buraya yazar.)

### Notlar (dev, 2026-10-21)
Karar gerektirmeyen, en dar yoldan seçilen küçük uygulama ayrıntıları:
1. **Sol menü ikonu yok.** D-c "ikon mevcut `archive` ikonu" diyor ama `RAIL_ITEMS`/`AppRail` bugün hiçbir öğede ikon taşımıyor (yalnız metin). Tutarlı kalması için Arşiv öğesi de ikonsuz eklendi.
2. **`loadAll` imzası değişmedi.** D-b'deki "en büyük numara" `loadAll`ın dönüşüne eklenseydi 30+ `toStrictEqual(state)` testi kırılırdı; aynı dosyada ayrı `loadMaxOrderNumber(db)` (`SELECT MAX(number) FROM orders`, `deleted` filtresiz) var, `startPersistence` ve `reloadFromDb` ikisini de çağırıp `hydrateOrders(orders, maxOrderNumber)`a verir. Davranış contract'taki gibi.
3. **`canDeleteCustomer(customer, orders)`** üçüncü `contracts` parametresi almıyor: sözleşme `Order.contract` alanında, `orders` zaten onu taşıyor. Kural aynı.
4. **Sıra ayrıntıları:** müşteri eşitlikte `id` artan. Arşiv görünümü (D-c) `archivedAt` azalan: müşteri ve sipariş bölümünün ikisi için; eşitlikte müşteri `createdAt` azalan, sipariş eski sipariş sırası (gün, numara). Eski "yalnız arşivliler" test beklentisi ve eşdeğerlik testinin kâhini bu sıraya güncellendi.
5. **Kod yapısı:** Müşteriler ve Arşiv ekranları aynı sonuç listesini kullanıyor (`SearchResultsList`, `useArchiveSearch`; eskiden `CustomersScreen` gövdesindeydi, kopyalanmadı). `RestoreMenuButton` -> `screens/archive/ArchiveMenuButton` (Arşivden Çıkar + Kalıcı Olarak Sil). `ArchiveView` tipi `archiveSearch.ts`te kaldı (arama ekseni), Müşteriler ekranı artık `CustomerFilter` kullanıyor.
6. **Silme eylemleri:** `deleteOrder` ve `deleteOrdersOfCustomer` ölçü store'unda, `deleteCustomer` `store/deleteCustomer.ts`te (iki store'a dokunduğu için, `archiveCustomer` kalıbı). Müşteri silmede önce siparişler, sonra müşteri çıkar. Silinen siparişin oda geçmişi (`historyByRoom`) ve açıksa seçimi temizlenir.
7. **Gözlem (düzeltilmedi, contract dışı):** çok dar pencerede (`wm size 1600x2560`, dikey) Arşiv sipariş tablosunun sağındaki ⋮ sütunu taşıyor ve kırpılıyor (sabit sütunlar + Müşteri/Eşleşme tabanları genişliği aşıyor; eski "Arşivdekiler" görünümünde de aynıydı). Yatay tablet genişliklerinde sorun yok. Menüde dört öğe dar pencerede taşmıyor.
8. **Emülatör dışında kalan:** fiyat penceresinde (PricingModal) pile sırası cihazda görülmedi; Ayarlar'daki liste ve ortak `pleatTypesNewestFirst` yardımcısı görüldü/testlendi. Yedekten geri yüklemede numara testle doğrulandı (cihazda yedek/geri yükleme denenmedi).
9. **Test verisi:** emülatörde kendi eklediğim kayıtlar (Dev1 arşivde imzalı #5, Dev3, PileA/PileB, bir sözleşme maddesi) duruyor. Yanlışlıkla Ayse Kilic'te açtığım boş #6 siparişi arşivlenip silindi (Ayse'nin #1/#2'sine dokunulmadı; yalnız numara sayacı 6'ya ilerledi).

### PM denetimi + doğrulama (2026-10-21, emülatör, release APK `1ccae4e`): geçti
tsc temiz, jest 1275/1275 (+21). Kurallar saf fonksiyonda (`domain/deletion.ts`), eylemler kuralı kendileri de denetliyor; silme yalnız store farkı → tombstone. Numara: `loadMaxOrderNumber` (silinmişler dahil `MAX(number)`) → `orderNumberFloor`; dev notu 2 (loadAll yerine ayrı fonksiyon) kabul.
- **Tablet senaryosu (ff55b87 → A+D):** eski sürüm temiz kuruldu; müşteri "Mehmet Oz", #1 ve #2; #2 eski arayüzdeki ⋮ → Arşivle ile arşivlendi. Yeni APK üstüne kuruldu → menüde `Arşiv`, Müşteriler'de `Arşivdekiler` çipi yok, müşteride 1 aktif sipariş.
- Arşiv ekranında #2 (`Arşivlendi · 20.10.2026`) → ⋮ `Arşivden Çıkar` / `Kalıcı Olarak Sil` → onay `Sipariş #2 silinsin mi? · Bu işlem geri alınamaz.` → silindi. Force-stop + açılış → `Arşivde kayıt yok.`
- **Numara:** sonrasında açılan sipariş **#3** (eski mantık #2 verirdi).
- **Model No:** Sipariş Özeti üst çubuğunda yalnız Sipariş Tarihi + Teslim Tarihi.
- İmzalı engel, müşteri sırası, pile sırası, dar menü: dev görüntüleri (`rd-d3-06/07`, `rd-d1-01/02`, `rd-d2-05`) denetlendi.
- Kabul edilen dev notları: menüde ikon yok (hiçbir öğede yok, tutarlı); dikey 1600×2560'ta arşiv tablosunun ⋮ sütunu kırpılıyor — öncesinde de vardı, uygulama yatay kullanılıyor, ayrı iş.
Geçti; push. A+D tek APK olarak tablete gönderilebilir.
