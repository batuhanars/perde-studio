# Çok Kayıtla Hız Ölçümü — Contract

**Tarih:** 2026-10-13 · **PM:** Opus · **Dev:** Sonnet
**Amaç:** perdeci gerçek kullanıma geçince kayıt birikecek (Faz 1: hepsi açılışta belleğe yüklenir, K4; arama bellekte, A-g). Yavaşlık varsa perdeci değil biz bulalım. **Bu tur ölçümdür, özellik değildir.** Sahibi onayı 2026-10-13 ("başla"); sıra: `memory/sira-2026-10-13`.

**Kod kuralı:** `main`'e ürün kodu girmez. Ölçüm için gereken geçici satırlar (zaman damgası `console.log`, `performance.now()`) yalnız yerel çalışma kopyasında; ölçüm bitince `git checkout` / `git stash drop` ile geri alınır. **Commit edilen tek şeyler:** veri üreten script (`scripts/perf/` altında, Node ya da Python, uygulama koduna import edilmez) ve bu contract'a yazılan sonuçlar. Dev push etmez, **tablete dokunmaz** (tablet ölçümü PM'in, §5).

## 1. Hacim (PM varsayımı)
Tasarımdaki sipariş numaraları (#142) ve tek dükkân, haftada ~15–20 sipariş → yılda ~1000. İki seviye:
| Seviye | Müşteri | Sipariş | Sipariş başına | Arşivli |
|---|---|---|---|---|
| **Y1** (1 yıl) | 350 | 1000 | 1–6 oda (ort. 3), oda başına 1–3 pencere, pencere başına 1–4 katman, %70'i fiyatlı, %40'ı kilitli, %30'unda aksesuar | %10 müşteri, %5 sipariş |
| **Y3** (3 yıl) | 1000 | 3000 | aynı dağılım | aynı oran |
| **Büyük sipariş** | — | Y3 içinde 1 adet | 12 oda × 3 pencere × 3 katman, tamamı fiyatlı, 6 aksesuar, kilitli | — |
Ad, oda adı (Salon, Salon 1, Mutfak, Yatak Odası, Çocuk Odası …), kumaş (katalogda 150 kumaş, 8 marka), tarihler 3 yıla yayılmış; gerçekçi Türkçe karakterli metinler. Veri, mevcut v6 şemasıyla **yedek dosyası** olarak üretilir (önceki turların `mkbackup.py` / `rz-mk.py` / `ar-mk.py` deseni) ve uygulamaya "Yedekten Geri Yükle" ile yüklenir; yani yükleme yolu da ölçülür. Script tekrar üretilebilir olsun (sabit tohum).

## 2. Ölçülecekler (her biri Y1 ve Y3'te, release APK, emülatör)
Her ölçüm **5 tekrar**, medyan ve en kötü yazılır.
1. **Soğuk açılış:** `am force-stop` → başlatma → müşteri listesinin ilk kartları ekranda (geçici log: uygulama başı, `loadAll` bitişi, liste ilk render). Ayrıca `am start -W` TotalTime.
2. **`loadAll` süresi** ve yüklenen satır sayısı.
3. **Arama:** "s" → "sa" → "sal" → "salon" tuş tuş (her harfte sorgu değişiminden sonuç render'ına kadar), "tul", bir telefon parçası, "142", tarih aralığı (3 ay), Arşivdekiler + boş arama. `searchArchive` süresi ve ekran render süresi ayrı.
4. **Müşteri detayı:** en çok siparişi olan müşteri (≥20 sipariş) açılış süresi.
5. **Büyük sipariş:** ölçü ekranı açılışı (tuval ilk çizim), oda değiştirme, bir ölçü girişinin kalıcı yazıma kadar süresi (persister flush), Sipariş Özeti açılışı.
6. **PDF:** büyük siparişin teklifi ve föyü (`printToFileAsync` süresi, sayfa sayısı, dosya boyutu).
7. **Yedek:** Yedek Al süresi ve dosya boyutu; Geri Yükle süresi.
8. **Bellek:** liste ekranında ve büyük sipariş açıkken `dumpsys meminfo` (TOTAL PSS).
9. **Karşılaştırma:** bugünkü küçük veriyle (5–10 sipariş) aynı ölçümlerden 1, 3, 5 (temel çizgi).

## 3. Eşikler (PM; aşan "sorun" diye işaretlenir, düzeltilmez)
- Soğuk açılış ≤ 2,5 sn (Y3) · arama her tuşta ≤ 100 ms (sonuç render dahil ≤ 150 ms) · müşteri detayı ≤ 300 ms · büyük sipariş ölçü ekranı ≤ 1 sn, özet ≤ 500 ms · ölçü girişi kalıcı yazım ≤ 200 ms · PDF ≤ 4 sn · Geri Yükle ≤ 10 sn.
- Eşik aşılırsa dev **sebebi ölçerek** yazar (hangi fonksiyon, hangi render; ör. "her tuşta `buildFabricLabelMap` yeniden kuruluyor", "liste sanallaştırılmamış, 1000 kart render ediliyor") ama **düzeltmez**; düzeltme ayrı contract.

## 4. Çıktı
Bu contract'ın §6'sına tablo: ölçüm · temel · Y1 · Y3 · eşik · durum (✓ / ⚠ / ✗), sonra bulgular (kök neden adayları, kanıtıyla). Emülatörün donanım bilgisi (AVD, RAM, host CPU) yazılır: emülatör tablet değildir, PM §5'te karşılaştırır. Ekran görüntüleri/loglar scratchpad'e `perf-` önekiyle.

## 5. PM: tablet karşılaştırması
SM-X210 (Snapdragon 695 sınıfı, emülatörden yavaş olabilir) üzerinde: tablette **önce Yedek Al** (mevcut test verisi) → Y3 yedeğini geri yükle → §2/1, 3, 5, 6 elle (kronometre + `am start -W`) → kendi yedeğini geri yükle, veri eski hâline döner. Sonuç §6'ya; düzeltme gerekiyorsa ayrı contract.

## 6. Sonuçlar
(Dev, 2026-10-13. Ölçüm: release APK + geçici ölçüm satırları, emülatör. Ürün kodu commit edilmedi; ölçüm satırları geri alındı.)

### 6.0 Ortam ve yöntem
- **Emülatör:** AVD `Perde_Tablet`, Android 36 (`google_apis_playstore`, x86_64), 4 çekirdek, **4 GB RAM** (`hw.ramSize=4096`), 2560x1600 @ 320 dpi, GPU host modu. **Host CPU: AMD Ryzen 7 7700 (8 çekirdek).** Emülatör tablet değildir (PM §5'te karşılaştırır). Konak makine ölçüm sırasında tek işte değildi: Y3 aramalarında aynı sorgu 29–142 sn arası oynadı; tabloda medyan / en kötü verilir.
- **Veri:** `scripts/perf/mkbackup.py` (sabit tohum 20261013, v6 şeması `migrations.ts`'ten okunur). Çıktılar `base` (4 müşteri / 8 sipariş, içinde 1 büyük sipariş), `y1` (350 / 1000), `y3` (1000 / 3000). y1 = 2615 oda, 5277 pencere, 13 240 katman, 597 aksesuar kalemi, 35 arşivli müşteri, 53 arşivli sipariş, 405 kilitli; y3 = 7772 oda, 15 505 pencere, 38 734 katman, 1656 kalem, 100 arşivli müşteri, 187 arşivli sipariş, 1186 kilitli. ≥20 siparişli müşteri "Kazım Yıldırım" (base 2, y1 25, y3 60). Büyük sipariş (12 oda x 3 pencere x 3 katman, hepsi fiyatlı, 6 aksesuar, kilitli): base #142 (Mustafa Aydın), y1 #551 (Emine Çakır), y3 #1651 (Burak Işık). Her seviyede sipariş no 142 vardır. Dosyalar "Yedekten Geri Yükle" ile yüklendi (yükleme yolu da ölçüldü).
- **Ölçüm satırları (geçici):** `console.log` + `performance.now()` / `Date.now()`: `_layout`, `startPersistence` (aç / migrate / loadAll / hydrate / flush), `loadAll`, `CustomersScreen` (`searchArchive` useMemo, render, commit, çift `requestAnimationFrame` = "frame"), `foldTurkish` (çağrı sayısı + toplam ms), `exportDocument`, `backupFiles`, `useBackupActions`. "commit" = React effect, "frame" = commit sonrası 2 rAF (JS tarafı; native boyama ayrıca yakalanmadı).
- **Süreler:** tuş / dokunma olayı JS'e ulaştığı andan başlar (klavye ve dokunmatik gecikmesi yok). Tarih/Arşiv satırlarındaki "dokun → frame" `adb input tap` gecikmesini (~100–150 ms) içerir. Aramada bir tuş render'ını bitirmeden sonraki basılmadı.
- Her ölçüm 5 tekrar (aksi belirtilmedikçe); tabloda **medyan / en kötü**.

### 6.1 Sonuç tablosu
Durum: ✓ eşik içinde · ⚠ eşiğe yakın ya da biraz üstü · ✗ eşiği aşıyor (düzeltme ayrı contract).

| Ölçüm | Temel (8 sipariş) | Y1 | Y3 | Eşik | Durum |
|---|---|---|---|---|---|
| Soğuk açılış → müşteri kartları frame (ms) | 650 / 966 | 2331 / 2810 | **5503 / 6005** | ≤2500 (Y3) | **✗** (Y1 sınırda) |
| `am start -W` TotalTime (ms, yalnız pencere) | 278 / 403 | 225 / 260 | 227 / 294 | — | bilgi |
| `loadAll` (SELECT + ağaç, ms; satır) | ~20; 513 | ~330; 35 557 | **~910**; 107 001 | — | bilgi |
| Kart render'ı: render→commit, →2. frame (ms) | 43, +54 | 824, +741 | **2231, +1924** | — | bkz. B |
| Arama "salon" son tuş: `searchArchive` (ms) | 138 / 148 | 9379 / 9565 | **29 140 / 29 405** | ≤100 | **✗ (temelde de)** |
| Arama "salon" son tuş: render dahil frame (ms) | 183 / 186 | 9833 / 10 043 | 30 509 / 31 224 | ≤150 | **✗ (temelde de)** |
| Arama "sa", "sal" (search ms) | 80, 138 | 6687, 9465 | 59 707, 45 018 | ≤100 | ✗ |
| Arama "tu", "tul" (search ms) | 85, 74 | 6302, 6347 | 49 844, 36 146 | ≤100 | ✗ |
| Arama telefon "0533 59" son tuş (search ms) | 171 / 176 | 11 610 / 11 822 | 34 212 / 34 504 | ≤100 | ✗ |
| Arama "142" son tuş (search ms) | 176 / 178 | 11 422 / 11 576 | 35 841 / 36 316 | ≤100 | ✗ |
| Tarih aralığı 3 ay: search / dokun→frame (ms) | 0,4–0,8 / 101–114 | 10–23 / 868–1134 | 17–24 / 1076–1217 | ≤100 / ≤150 | search ✓, render ✗ |
| Arşivdekiler: search / dokun→frame (ms) | 0,1–1,8 / 74–85 | 2–9 / 439–500 | 9–37 / 1336–1699 (n=4) | ≤100 / ≤150 | search ✓, render ✗ |
| Müşteri detayı, en çok siparişli müşteri (frame ms) | 83 / 104 | 187 / 217 (25 sipariş) | **430 / 580** (60 sipariş) | ≤300 | Y3 ⚠/✗ |
| Büyük sipariş ölçü ekranı açılışı (frame ms) | 157 / 428† | 144 / 230† | 153 / 291† | ≤1000 | ✓ |
| Büyük sipariş oda değiştirme (frame ms, n=6) | 114 / 136 | 104 / 164 | 98 / 116 | — | ✓ |
| Ölçü girişi → kalıcı yazım, persister flush (ms, n=6) | 4,7–8,1 | 5,6–9,5 | 7,2–18,1 (kilit açma 48,7) | ≤200 | ✓ |
| Sipariş Özeti açılışı (frame ms) | 320 / 375 | 320 / 350 | 288 / 350 | ≤500 | ✓ |
| PDF Teklif (html + `printToFileAsync`, ms) | 336 / 641† | 340 / 686† | 333 / 429 (ilk soğuk **1826**) | ≤4000 | ✓ |
| PDF Föy (ms) | 286 / 310 | 305 / 317 | 279 / 307 | ≤4000 | ✓ |
| PDF sayfa / boyut | 7 · 148 KB teklif, 134 KB föy | 7 · 148 / 133 KB | 7 · 147 / 132 KB | — | bilgi (sayfa sayısı ham PDF sayımı) |
| Yedek Al: `VACUUM INTO` (ms) / dosya | 22 / 176 128 B | 47 / 3 571 712 B | 84 / 93 · 10 612 736 B | — | ✓ |
| Geri Yükle: inspect, kopya, reload (ms) | 4, 25, 8 | 48, 123, 325 | 128, 393, 946 | — | bilgi |
| Geri Yükle: onay → liste kullanılabilir | ~0,1 sn | ~2,6 sn (453 + 2108 render) | **~7,7 sn** (1339 + ~6400 render), en kötü ~9,0 | ≤10 sn | ⚠ (Y3) |
| Bellek TOTAL PSS, liste ekranı (MB, 3 çalıştırma) | 79–93 | 224–228 | **492–494** | — | bilgi |
| Bellek TOTAL PSS, büyük sipariş açık (MB) | 123–124 | 144 | 194–195 | — | bilgi |

† İlk açılış / ilk üretim (soğuk); sonraki dört tekrar ölçü ekranında 120–185 ms, PDF'te 280–390 ms. Temel soğuk açılış ilk koşuda 526, ikincide 650 ms çıktı (gürültü ±100 ms). Arama dizilerinin ilk tuşu (s, t, 0, 1) önceki sorgudan artık karıştırabildiği için tabloya alınmadı.

### 6.2 Eşiği aşanlar ve kök neden (ölçerek)
**A. Arama: `foldTurkish` = `toLocaleLowerCase('tr-TR')` (✗, ana sorun).** Uygulama içinde 5000 çağrılık mikro-ölçüm (Hermes, release, emülatör): `toLocaleLowerCase('tr-TR')` **2496 ms (0,50 ms/çağrı)**, `toLowerCase()` 3,3 ms, `replace(/[çğıöşü]/g)` 5,8 ms; yerel ayarlı küçültme ≈ 700 kat yavaş. `searchArchive` her tuşta her siparişin her odası için oda adını, her katmanın ürün tipi etiketini ve kumaş etiketini yeniden katlıyor (`roomMatches`, `archiveSearch.ts`): **sipariş başına ≈ 34 `foldTurkish` çağrısı** (temel 268–352 çağrı; Y1 21 181–26 833; Y3 64 514–79 963). Sayaçla ölçüm: Y3 "s" sorgusunda `searchArchive` 10 131 ms, bunun **9 665 ms'i (%95) `foldTurkish`**; Y1 "s": 3569 ms içinde 3387 (%95); temel "salon": 138 ms içinde 133 (%96). Katlama sorgudan bağımsız çalışıyor (boş olmayan her sorguda), telefon ve "142" aramaları da aynı bedeli ödüyor. Çağrı yeri (her tuşta, her sipariş için, önbelleksiz) + fonksiyonun içeriği (yerel ayarlı küçültme) kök neden. Temel veride bile 3. tuştan sonra ≤100 ms eşiği aşılıyor (138–176 ms): sorun veri hacminden önce var, hacimle doğrusal büyüyor.
Hızlı yazımda (`input text salon`, 5 tuş ardışık) Y3'te UI >80 sn dondu (tek `searchArchive` çağrısı 77 sn ölçüldü).

**B. Kart ve sonuç listeleri sanallaştırılmamış (✗: soğuk açılış, arama sonrası render, Arşiv / tarih render'ı).** `CustomersScreen` listeyi `ScrollView` + `map` ile çiziyor: Y3'te 900 kartın tamamı bağlanıyor (soğuk açılışta render→commit 2231 ms; sonra `CustomerGrid.onLayout`un `setRowWidth`ı bütün kartları ikinci kez render ediyor: +1924 ms; toplam 5,5 sn). Arama sonuçlarında Y3 "s" için 2805 sipariş satırı: commit +6,5 sn, frame +5 sn (aramanın 10 sn'sine ek). Tarih aralığı (232–246 satır) 0,9–1,2 sn, Arşivdekiler (100 müşteri + 187 sipariş) 1,3–1,7 sn render. Bellek de buna bağlı: Y3 liste ekranı 492 MB PSS, büyük sipariş açıkken 195 MB. Kart başına `orders.filter(customerId)` (900 x 3000 koşul) ayrıca var; **ölçülmedi** (kök neden adayı).

**C. Soğuk açılışta `loadAll` ilk frame'den önce (⚠).** Y3'te SELECT 790 ms (107 001 satır, ≈7,4 µs/satır) + ağaç kurma ≈120 ms; kapı (`usePersistenceGate`) bitene kadar boş zemin gösteriyor (Y3 ≈0,9 sn, Y1 ≈0,33 sn). Y3 açılışının ≈%75'i B'deki render, ≈%17'si `loadAll`.

**D. Müşteri detayı Y3 (⚠/✗).** 60 siparişli müşteri: commit 162 ms, frame 430 ms (eşik 300). Kök neden **ölçülmedi**: commit→frame arası ≈270 ms; 25 siparişte toplam 187 ms. Aday: sipariş tablosunda satır başına `orderSummary` ve ikinci render geçişi.

**E. Geri Yükle Y3 (⚠).** Dosya kopyası + `loadAll` ≈1,3 sn (inspect ayrıca 0,13 sn); asıl süre `reloadFromDb` sonrası müşteri listesinin yeniden çizilmesi (B), ≈6,4 sn → onaydan kullanılabilir listeye ≈7,7 sn (en kötü ≈9,0). Y3'te ilk iki tekrarda son frame logu kaçtı (liste süresi n=3).

### 6.3 Eşik içinde kalanlar
Ölçü ekranı açılışı (≈150–290 ms), oda değiştirme (≈100 ms), kalıcı yazım (≤18 ms; tek sipariş farkı, 3000 siparişten etkilenmiyor), Sipariş Özeti (≈290–320 ms), PDF (teklif / föy ≈0,3 sn; ilk soğuk üretim 1,8 sn), Yedek Al (≤93 ms, 10,6 MB), boş sorgulu `searchArchive` halleri (tarih aralığı / Arşivdekiler ≤37 ms). Büyük siparişin boyutu (12 oda, 36 pencere) sorun çıkarmadı; darboğaz **kayıt sayısı ve arama**.

### 6.4 Ölçülemeyenler / sınırlar
- Tuval ilk çizimi (Skia) ayrı yakalanmadı; "ölçü ekranı açılışı" JS commit + 2 rAF'tir.
- Tarih aralığı 3 aylık aralıkla (13.07–13.10) ölçüldü; "Bu ay" çipi ölçülmedi.
- PDF sayfa sayısı ham PDF'te `/Type /Page` sayımıdır, doğrulanmadı; sayfa görseli açılmadı.
- `toLocaleLowerCase('tr-TR')` maliyeti Android ICU / cihaza göre değişebilir: tabletle doğrulanmalı (PM §5).

### 6.5 Geride kalanlar
- Emülatörde **ölçüm satırlı (geçici) release APK** kurulu ve `base` veri seti yüklü; temiz derleme gerekirse PM ister. İndirilenler'de `perf-base.db`, `perf-y1.db`, `perf-y3.db` (+ önceki turların `ar-*.db`) duruyor. Fiziksel tablete dokunulmadı.
- Ham loglar, ekran görüntüleri ve JSON'lar scratchpad'de `perf-` önekiyle (`perf-cold-*.json`, `perf-search-*.json`, `perf-restore-*.json`).


## 7. PM: tablet
Karşılaştırma bu turda yapılamadı: tablet bağlı değildi. Düzeltmeden sonra `archive/ARAMA_HIZI_CONTRACT.md` §8'de yapıldı (Y3 tablet sonuçları orada). Tur kapandı (2026-10-13).
