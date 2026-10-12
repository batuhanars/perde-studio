# Fiyat Düzeltme Turu — Contract

**Tarih:** 2026-10-12 · **PM:** Opus · **Dev:** Sonnet
**Kaynak:** `contracts/archive/FIYAT_CONTRACT.md` §10 gözlemleri 1–4 (emülatör + SM-X210 §8). Sahibi kararları 2026-10-12.

Tek tur (R). Kapsam yalnız aşağıdaki dört madde. Sipariş Özeti bu turda YOK.

---

## 1. Kararlar: KİLİTLİ

### D1. Yedek onayında çevrimdışı uyarısı (sahibi: "uyarı metni")
**Sorun:** tablet internetsizken Drive yüklemeyi kuyruğa alıyor ("Bağlantı yok"); usta "Yedek dosyası kaydedildi mi?" sorusuna Evet deyince "Son yedek" yazılıyor ama dosya tabletin dışına çıkmamış. 10-10 yedekleri 10-12'ye kadar kuyrukta bekledi.

**Çözüm:** yalnız metin. `src/screens/backup/useBackupActions.ts` onay penceresinin gövde metni şu olur (başlık ve düğmeler aynı):

> Dosyayı Drive'a, iCloud'a ya da bilgisayara kaydettiysen Evet'e dokun. Drive'a yüklediysen önce dosyayı Drive'da gör: internet yoksa yükleme bekler, yedek henüz tabletin dışında değildir.

- İnternet kontrolü, yeni paket, yeni ekran YOK (sahibi seçmedi).
- Test: `useBackupActions.test.ts`'teki metin beklentisi güncellenir.

### D2. Otomatik miktar yalnız girdisi değişen katmanda yeniden hesaplanır (sahibi: "yalnız değişen satır")
**Sorun:** pencerede herhangi bir eylem (ör. güneşlik eklemek) `recomputeWindowQuantities` ile penceredeki BÜTÜN otomatik katmanları o anki ayarla yeniden yazıyor. Cihazda: pay 30 iken 9,30 olan tül, pay 20'ye dönüldükten sonra aynı pencereye güneşlik eklenince kendiliğinden 9,20 oldu. F4 ("ayar değişikliği geriye işlemez") dolaylı yoldan deliniyor. P1'de kabul edilen "bütün otomatik katmanlar" davranışı bu kararla **değişir**.

**Kural:** otomatik moddaki bir katmanın `quantity`'si yalnız **o katmanın miktar girdisi** değiştiğinde yeniden hesaplanır. Miktar girdisi (F2 ile aynı):

| Ürün | Girdi |
|---|---|
| tül, güneşlik | `effectiveWidth` (kendi genişliği ya da pencere toplamı) |
| fon | katmanın `width`i |
| stor, jaluzi, plise | `width`, `height` |
| tül, fon | + `pricing.pleatTypeId` |

- Pay ve katsayı **girdi sayılmaz** (ayardır, F4). Pile türünün kimliği girdidir; o pile türünün katsayısı ayardır.
- Yeni eklenen katman: ilk hesap yapılır (bugünkü gibi).
- `resetLayerQuantity` ("Önerilene dön"): o katmanı her zaman o anki ayarla hesaplar (bugünkü gibi).
- Tül/güneşlik kendi genişliği boşken pencere parçası değişirse `effectiveWidth` değişir → o katman yeniden hesaplanır (doğru; girdisi değişti). Kendi genişliği doluysa pencere parçası onu etkilemez.

**Uygulama (öneri, dev uyarlayabilir ama davranış bu):** `recomputeAutoQuantities(before, after, pleatTypes, settings)` — `after`taki her otomatik katman için `before`daki aynı `id`li katmanla miktar girdisi karşılaştırılır; `before`da yoksa ya da girdi farklıysa hesaplanır, aynıysa dokunulmaz. Hiçbir şey değişmezse aynı pencere nesnesi döner (bugünkü kural). `quantity.ts` / çağıran eylemler `before` penceresini geçirir. Yeni store eylemi yazılmaz.

**Testler (zorunlu):**
1. Cihaz senaryosu: tül 300 + 3lü, pay 30 ile otomatik 9,30 → pay 20 → aynı pencereye güneşlik ekle → tül **9,30 kalır**; güneşlik pay 20 ile hesaplanır.
2. Pay 20'ye döndükten sonra tülün kendi genişliği 310 yapılır → tül 310 × 3 + 20 = 9,50 (yeni ayarla, çünkü kendi girdisi değişti).
3. Kendi genişliği boş tül + pencere parçası değişir → tül yeniden hesaplanır; aynı penceredeki genişliği dolu güneşlik hesaplanmaz.
4. Stor yüksekliği değişir → yalnız stor yeniden hesaplanır.
5. Pile seçimi değişir → yalnız o katman.
6. Geri al / ileri al bugünkü gibi çalışır (mevcut testler geçer).
7. Var olan F4 testleri: "bütün otomatik katmanlar yeniden hesaplanır" varsayan test varsa bu karara göre güncellenir; güncellenen her test P-notlarında adıyla yazılır.

### D3. Katalogda aynı kumaş ikinci kez kaydedilmez (sahibi: "engelle")
**Kural:** aktif (arşivsiz) kayıtlar arasında **marka + model + renk + birim** aynıysa yeni kayıt ve düzenleme reddedilir.
- Karşılaştırma: kırpılmış, Türkçe küçük harfe çevrilmiş metin (`toLocaleLowerCase('tr-TR')`; mevcut `searchFabrics`'in normalizasyonu varsa o kullanılır, ikinci normalizasyon yazılmaz). Renk boş ile `null` aynı sayılır.
- Birim fiyat anahtarın parçası **değil**.
- Arşivli kayıt çakışma sayılmaz (pile türlerindeki `validatePleatType` kuralının aynısı). Düzenlemede kaydın kendisi çakışma sayılmaz (`editingId`).
- Hata metni formda, pile formundaki gibi inline: **"Bu kumaş katalogda zaten var."** Kayıt oluşmaz, form açık kalır.
- Saf fonksiyon (`domain/catalog.ts`, ör. `findDuplicateFabric` ya da `validateFabric`), testli: büyük/küçük harf + Türkçe harf ("İpek"/"ipek"), boş renk/`null`, farklı birim çakışmaz, arşivli çakışmaz, düzenlemede kendisi çakışmaz.
- Mevcut çift kayıtlar (emülatördeki 3 "Tac Gold V2") **temizlenmez**, migration yok. Yalnız yeni kayıt/düzenleme engellenir.

### D4. `AppText` renk çakışması (gözlem 1)
**Sorun:** `AppText` varyantı bir renk sınıfı taşıyor (`body`: `text-text`, `subtitle`: `text-text-secondary`, `label`: `text-text-label`, …). Çağıran `className`'de başka renk verince (`text-primary`, `text-danger-fg`) hangisinin kazanacağı belirsiz; "Önerilene dön" koyu çıkıyor. P2'de üç yere inline `#B3453F` yaması kondu.

**Çözüm:** `src/components/ui/textClassName.ts` `mergeTextClassName`, boyut için yaptığını renk için de yapar: çağıran bir **yazı rengi** sınıfı veriyorsa varyantın renk sınıfı elenir.
- Yazı rengi sınıfı = `text-` ile başlayan, boyut (`TEXT_SIZE_CLASS`) **ve** hizalama (`text-left|center|right|justify|start|end`) olmayan sınıf. Başka `text-` kullanımı varsa (ör. `text-ellipsis`) dev tarar, listeye ekler.
- Testler `textClassName.test.ts`'te: renk ezme, boyut + renk birlikte, hizalama sınıfı rengi elemez, className yokken varyant aynen.
- Üç inline yama (`ActionMenu.tsx`, `FabricFormBox.tsx`, `PleatTypeFormBox.tsx`'teki `DANGER_FG = '#B3453F'`) kaldırılır, `text-danger-fg` sınıfına döner.
- **Yan etki listesi zorunlu:** bu değişiklik, bugün rengi sessizce kaybeden HER `AppText` çağrısının rengini değiştirir. Dev, `AppText` çağrılarında `className` içinde renk sınıfı olup varyant rengiyle farklı olan yerleri tarar ve P-notlarına **dosya:satır + varyant rengi → className rengi** listesi olarak yazar. Liste PM'in emülatör kontrolünün girdisidir. Rengi değişen yerlerden biri tasarıma aykırı görünürse dev ona dokunmaz, listeye "şüpheli" diye işaretler.

---

## 2. Tur R

Her şey tek turda. `npx tsc --noEmit` temiz · `npx jest` tamamı geçiyor · emülatör (dev deneyebilirse; Perde_Tablet AVD, 8081 boş). **Dev push etmez, tablete dokunmaz.**

Emülatör (dev ya da PM):
1. Yedek Al → onay penceresinde yeni metin.
2. D2 test 1'in ekranda karşılığı: pay 30 → tül 9,30 → pay 20 → aynı pencereye güneşlik → tül satırı 9,30 ve pencerede "Ayarlar değişmiş · şimdiki ayarla: … = 9,20 mt".
3. Katalogda var olan bir kumaşı küçük harfle yeniden gir → "Bu kumaş katalogda zaten var.", kayıt oluşmaz. Aynı kumaş başka birimle → kaydedilir.
4. "Önerilene dön" teal; pile "Kaldır" ve form hata metinleri kırmızı; D4 listesindeki ekranlar gözle taranır.

## 3. PM cihaz doğrulaması (SM-X210, release APK)
1. Güncelleme kaldırmadan kurulur; veriler yerinde.
2. Emülatör 1–4 tablette.
3. Geçerse push, contract arşive.

## 4. Açık sorular: dev karar VERMEZ
(Dev buraya yazar.)
